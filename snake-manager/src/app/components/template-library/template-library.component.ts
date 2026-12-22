import { JsonPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, forwardRef, inject, input, output, signal } from '@angular/core';
import {
  TEMPLATE_KINDS, TemplateDefinition, TemplateLibrary, initialTemplateBody, isReservedTemplateName, kindLabel
} from 'src/app/models/templateLibrary';
import { AdventureContext } from 'src/app/variables/adventure-context';
import { EmitEvent } from 'src/app/models/EmitEvent';
import { eEmitEvent } from 'src/app/enums/eEmitEvent';
import { EventBusService } from 'src/app/services/event-bus.service';
import { UserTemplateService } from 'src/app/services/user-template.service';
import { CONVERTIBLE_KINDS, ConversionPlan, planConversion } from 'src/app/variables/template-conversion';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { findTemplateUses } from 'src/app/variables/template-registry';
import { TemplateDefinitionEditorComponent } from '../template-definition-editor/template-definition-editor.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { SectionContext } from '../section-parameters/section-context';

/** Whether a body fits a value type, for "give it a type" (the schema checks the node types). */
type FitCheck = (kind: string, value: unknown) => boolean;

/**
 * A section's templates (`define_templates`): add one with a name and a type, edit its body with the type's editor and
 * mark fields as parameters; rename or remove it (its uses are listed first, and renamed on save). Untyped templates are
 * kept read-only and can be given a type their body fits. Edits the library in place.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JsonPipe, forwardRef(() => TemplateDefinitionEditorComponent), TemplatedBadgeComponent],
  selector: 'app-template-library',
  templateUrl: './template-library.component.html'
})
export class TemplateLibraryComponent {
  readonly library = input.required<TemplateLibrary>();
  readonly key = input.required<string>();
  readonly changed = output<void>();

  private readonly adventure = inject(AdventureContext, { optional: true });
  private readonly section = inject(SectionContext, { optional: true });
  private readonly userTemplates = inject(UserTemplateService);
  private readonly events = inject(EventBusService);
  private readonly toastr = inject(ToastrService, { optional: true });
  readonly kinds = TEMPLATE_KINDS;
  readonly kindLabel = kindLabel;
  readonly isReserved = isReservedTemplateName;

  private readonly revision = signal(0);
  readonly definitions = computed(() => { this.revision(); return [...this.library().definitions]; });
  readonly invalid = computed(() => { this.revision(); return this.library().invalid(); });
  /** Checks bodies against the engine's schema, once loaded. */
  private readonly fits = signal<FitCheck | null>(null);

  /** The types an untyped template's body fits. */
  fittingKinds(definition: TemplateDefinition): string[] {
    this.loadFits();
    const fits = this.fits();
    return fits === null ? [] : TEMPLATE_KINDS.map(k => k.kind).filter(kind => fits(kind, definition.value));
  }

  private fitsRequested = false;

  /** Loads the schema check on first need (an untyped template is shown). */
  private loadFits(): void {
    if (this.fitsRequested || this.adventure === null) {
      return;
    }
    this.fitsRequested = true;
    void this.adventure.tools().then(tools => {
      if (tools !== null) {
        this.fits.set((kind, value) => kind === 'number'
          ? typeof value === 'number'
          : tools.validator.hasDefinition(kind) && tools.validator.validate(kind, value, { partial: true }).length === 0);
      }
    });
  }

  /**
   * The templates shown open; those loaded start collapsed, and one just added starts open so it can be edited (their
   * editors stay rendered, only hidden, and the name is read-only). One with an empty or repeated name is shown open,
   * since its name must be fixed.
   */
  private readonly opened = signal<ReadonlySet<TemplateDefinition>>(new Set());

  isOpen(definition: TemplateDefinition): boolean {
    return this.opened().has(definition) || this.invalid().has(definition);
  }

  toggle(definition: TemplateDefinition): void {
    this.opened.update(open => {
      const next = new Set(open);
      if (!next.delete(definition)) {
        next.add(definition);
      }
      return next;
    });
  }

  add(name: string, kind: string): void {
    const definition = TemplateDefinition.create(name.trim(), kind, initialTemplateBody(kind));
    this.library().definitions.push(definition);
    this.opened.update(open => new Set([...open, definition]));
    this.edited();
  }

  rename(definition: TemplateDefinition, input: HTMLInputElement): void {
    const name = input.value.trim();
    const uses = this.uses(definition.name);
    if (uses.length > 0 && name !== definition.name &&
      !confirm(`Rename "${definition.name}" to "${name}"? Its uses are renamed too when the section is saved:\n${uses.join('\n')}`)) {
      input.value = definition.name;
      return;
    }
    definition.name = name;
    this.edited();
  }

  remove(definition: TemplateDefinition): void {
    const uses = this.uses(definition.name);
    const message = uses.length > 0
      ? `Remove "${definition.name}"? These uses would no longer find it:\n${uses.join('\n')}`
      : `Remove "${definition.name}"?`;
    if (confirm(message)) {
      this.library().definitions = this.library().definitions.filter(d => d !== definition);
      this.edited();
    }
  }

  giveType(definition: TemplateDefinition, kind: string): void {
    if (kind !== '') {
      definition.kind = kind;
      this.edited();
    }
  }

  // ---------- conversion into a user template ----------

  /** The conversion being confirmed; null: none. */
  readonly conversion = signal<{ definition: TemplateDefinition; name: string; plan: ConversionPlan } | null>(null);
  readonly converting = signal(false);

  /** Offered for the types a user template can have, inside an adventure. */
  convertible(definition: TemplateDefinition): boolean {
    return this.adventure !== null && definition.kind !== null && CONVERTIBLE_KINDS.includes(definition.kind);
  }

  async startConversion(definition: TemplateDefinition): Promise<void> {
    try {
      await this.userTemplates.ensureLoaded();
    } catch {
      this.toastr?.error('Your templates could not be loaded.', 'Conversion failed');
      return;
    }
    this.plan(definition, definition.name);
  }

  plan(definition: TemplateDefinition, name: string): void {
    const place = this.section?.place() ?? { mapIndex: null, device: 'general' as const };
    const plan = this.section?.hasUnsavedChanges()
      ? { items: [], disabled: [], error: 'Save or cancel the changes of this section first.' }
      : planConversion(this.adventure?.configuration() ?? {}, { name: definition.name, ...place }, name, this.userTemplates.templates());
    this.conversion.set({ definition, name, plan });
  }

  cancelConversion(): void {
    this.conversion.set(null);
  }

  /** Enables what must be enabled, creates the user templates (all or none) and saves the adventure with their uses. */
  async convert(): Promise<void> {
    const conversion = this.conversion();
    if (conversion === null || conversion.plan.error !== null || this.converting()) {
      return;
    }
    const { items, disabled } = conversion.plan;
    this.converting.set(true);
    try {
      for (const template of disabled) {
        await firstValueFrom(this.userTemplates.update(template._id, { enabled: true }));
      }
      const ids = await firstValueFrom(this.userTemplates.createBatch(items.map(item =>
        ({ key: item.key, name: item.userName, template_type: item.type, template: item.body }))));
      // the editors need the new templates before they reload; the save goes on without them
      await this.userTemplates.reload().catch(() => this.toastr?.warning('Your templates could not be reloaded.'));
      this.adventure?.convertOnSave(items.map(item =>
        ({ name: item.name, mapIndex: item.mapIndex, device: item.device, id: ids[item.key] })));
      this.conversion.set(null);
      this.events.emit(new EmitEvent(eEmitEvent.updateJson, null));
    } catch (error) {
      const message = error instanceof HttpErrorResponse ? (error.error as { message?: string } | null)?.message : undefined;
      this.toastr?.error(message ?? 'The template could not be converted.', 'Conversion failed');
    } finally {
      this.converting.set(false);
    }
  }

  /** Where the saved template of that name (defined in this section) is used. */
  uses(name: string): string[] {
    const place = this.section?.place() ?? { mapIndex: null, device: 'general' as const };
    return this.adventure === null ? [] : findTemplateUses(this.adventure.configuration(), name, place.mapIndex, place.device);
  }

  edited(): void {
    this.revision.update(n => n + 1);
    this.changed.emit();
  }
}
