import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { filter } from 'rxjs';
import { CheckedGeneration, GeneratedGraphic, GenerationRequest, SNAKE_TYPES, graphicNameErrors } from '../../models/graphicGeneration';
import { GraphicControl, graphicControls } from '../../models/graphicTemplate';
import { GRAPHIC_KINDS, GraphicKind, kindLabel } from '../../models/templateLibrary';
import { TemplateUse, referenceForm } from '../../models/templateUse';
import { GraphicGenerationService, isPair } from '../../services/graphic-generation.service';
import { apiMessage } from '../../services/public-template.service';
import { UnusedGraphicsService } from '../../services/unused-graphics.service';
import { hasKeys } from '../../utils';
import { GraphicParametersComponent } from '../graphic-parameters/graphic-parameters.component';
import { GraphicPreviewComponent } from '../graphic-preview/graphic-preview.component';

/** The value of the type selector for the snake's head and body together. */
const SNAKE = 'snake';

/**
 * The dialog that makes a graphic from words: the request, the wait and the result, which can be tried, accepted,
 * kept for later, discarded or changed. Its state is in `GraphicGenerationService`, so it can be closed meanwhile. It is one, at the
 * app's root: it opens over any other dialog.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, GraphicParametersComponent, GraphicPreviewComponent],
  selector: 'app-graphic-generator',
  templateUrl: './graphic-generator.component.html'
})
export class GraphicGeneratorComponent {
  readonly generation = inject(GraphicGenerationService);
  private readonly unused = inject(UnusedGraphicsService);
  private readonly toastr = inject(ToastrService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly maxText = 1000;
  readonly kindLabel = kindLabel;
  readonly target = this.generation.target;
  readonly request = this.generation.request;
  readonly current = this.generation.current;

  // ---------- request ----------

  readonly type = computed(() => isPair(this.request().types) ? SNAKE : this.request().types[0]);
  /** The types to choose from: all of them, or what fits the place. */
  readonly types = computed((): { value: string; label: string }[] => {
    const { kind, pair, base } = this.target() ?? {};
    const only = base?.template_type ?? kind;
    return [
      ...GRAPHIC_KINDS.filter(option => only === undefined || option.kind === only).map(({ kind: value, label }) => ({ value, label })),
      ...(base === undefined && (only === undefined || pair) ? [{ value: SNAKE, label: 'Snake head and body' }] : [])
    ];
  });
  /** An effect is always animated. */
  readonly asksAnimation = computed(() => this.request().types[0] !== 'graphic_effect');
  readonly unavailable = computed(() => this.generation.quota()?.available === false);
  readonly noneLeft = computed(() => this.generation.quota() !== null && !this.unavailable() && this.generation.left() === 0);
  /** True when a request that counts can be sent. */
  readonly canAsk = computed(() => this.generation.quota() !== null && !this.unavailable() && !this.noneLeft() && !this.generation.sending());

  setType(value: string): void {
    this.edit({ types: value === SNAKE ? SNAKE_TYPES : [value as GraphicKind] });
  }

  edit(changes: Partial<GenerationRequest>): void {
    this.request.update(request => ({ ...request, ...changes }));
  }

  generate(): void {
    if (this.canAsk() && this.request().text.trim() !== '') {
      void this.generation.generate();
    }
  }

  /** The start of the next UTC day. */
  nextDay(): Date {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  }

  // ---------- result ----------

  readonly step = computed(() => {
    const generation = this.current();
    return generation === null ? 'request' : generation.problems.length > 0 ? 'failed' : generation.status;
  });
  readonly graphics = computed(() => this.current()?.graphics ?? []);
  /** The parameters of the result; one that head and body share has one control. */
  readonly controls = computed(() => {
    const controls = new Map<string, GraphicControl>();
    for (const graphic of this.graphics()) {
      for (const control of graphicControls(graphic.template, graphic.parameter_info, graphic.template_type)) {
        if (!controls.has(control.name)) {
          controls.set(control.name, control);
        }
      }
    }
    return [...controls.values()];
  });
  /** The values being tried; another result starts from its defaults. */
  readonly values = linkedSignal<CheckedGeneration | null, Record<string, unknown>>({ source: this.current, computation: () => ({}) });
  /** The values of each graphic, only of its own parameters. */
  readonly ownValues = computed(() => this.graphics().map(graphic => {
    const names = graphicControls(graphic.template, graphic.parameter_info, graphic.template_type).map(control => control.name);
    return Object.fromEntries(Object.entries(this.values()).filter(([name]) => names.includes(name)));
  }));
  readonly names = linkedSignal<CheckedGeneration | null, string[]>({
    source: this.current, computation: generation => (generation?.graphics ?? []).map(graphic => graphic.name)
  });
  /** What is wrong with each name. */
  readonly nameErrors = linkedSignal<CheckedGeneration | null, (string | null)[]>({ source: this.current, computation: () => [] });
  readonly acceptError = linkedSignal<CheckedGeneration | null, string | null>({ source: this.current, computation: () => null });
  readonly accepting = signal(false);
  /** Where the templates are created. */
  readonly destination = linkedSignal(() => this.target()?.library ? 'map' as const : 'user' as const) as ReturnType<typeof signal<'map' | 'user'>>;
  /** The result was asked for elsewhere and does not fit this place: it is created, but not used here. */
  readonly foreign = computed(() => {
    const kind = this.target()?.kind;
    const generation = this.current();
    return kind !== undefined && generation !== null && !generation.types.includes(kind);
  });
  readonly changeText = linkedSignal<CheckedGeneration | null, string>({ source: this.current, computation: () => '' });

  setName(index: number, name: string): void {
    this.names.update(names => names.map((value, i) => i === index ? name : value));
    this.nameErrors.set([]);
  }

  askChange(): void {
    if (this.canAsk() && this.changeText().trim() !== '') {
      void this.generation.change(this.changeText());
    }
  }

  /** Back to the request, or to the result a declined or failed change started from. */
  leave(): void {
    if (this.generation.previous().length > 0) {
      this.generation.goBack();
    } else {
      this.generation.forget();
    }
  }

  readonly canRetry = computed(() => {
    const generation = this.current();
    return !this.generation.sending() && !this.unavailable() && ((generation?.free_retries ?? 0) > 0 || !this.noneLeft());
  });

  /** Creates the templates with the names written, all or none, and uses them in the place the dialog was opened from. */
  async accept(): Promise<void> {
    const generation = this.current();
    const target = this.target();
    if (this.accepting() || generation === null || target === null || this.step() !== 'ready') {
      return;
    }
    const graphics = this.graphics().map((graphic, i): GeneratedGraphic => ({ ...graphic, name: this.names()[i].trim() }));
    const toMap = this.destination() === 'map' && !!target.library;
    const names = graphics.map(graphic => graphic.name);
    const values = this.ownValues();
    this.acceptError.set(null);
    this.accepting.set(true);
    try {
      const errors = toMap ? graphicNameErrors(names, (a, b) => a === b, name => target.library?.taken(name) ?? false)
        : await this.unused.nameErrors(names);
      this.nameErrors.set(errors);
      if (errors.some(error => error !== null)) {
        return;
      }
      // as a map template it is still unused until the section is saved
      const references = toMap ? names : (await this.unused.save(generation, names)).map(template => template._id);
      if (toMap) {
        target.library?.addGraphics(graphics, generation._id);
      }
      if (target.use && !this.foreign()) {
        target.use(new Map(graphics.map((graphic, i) => [graphic.template_type, this.useOf(references[i], toMap, values[i])])));
      }
    } catch (error) {
      this.acceptError.set(apiMessage(error) ?? 'It could not be created. Please try again.');
      return;
    } finally {
      this.accepting.set(false);
    }
    this.toastr.success(`${graphics.map(graphic => `"${graphic.name}"`).join(' and ')} ${graphics.length === 1 ? 'is' : 'are'} now in ${toMap ? 'this section: save it to keep them' : 'your templates'}.`);
    this.generation.finish();
    target.accepted?.();
  }

  /** Leaves the result in Unused graphics and goes back to the request, to ask for another graphic. */
  keep(): void {
    if (this.accepting()) {
      return;
    }
    const names = this.graphics().map(graphic => `"${graphic.name}"`);
    this.generation.keepForLater();
    this.toastr.success(`${names.join(' and ')} ${names.length === 1 ? 'is' : 'are'} in Unused Graphics.`);
  }

  /** Deletes the result for good, once confirmed, and goes back to the request. */
  async discard(): Promise<void> {
    const names = this.graphics().map(graphic => `"${graphic.name}"`).join(' and ');
    if (this.accepting() || !confirm(`Discard ${names}? It is deleted for good.`)) {
      return;
    }
    this.acceptError.set(null);
    this.accepting.set(true);
    try {
      await this.generation.discard();
    } catch (error) {
      this.acceptError.set(apiMessage(error) ?? 'It could not be discarded. Please try again.');
    } finally {
      this.accepting.set(false);
    }
  }

  private useOf(name: string, local: boolean, values: Record<string, unknown>): TemplateUse {
    const use = new TemplateUse();
    use.form = referenceForm(local ? undefined : 'user');
    use.name = name;
    use.parameters = values;
    use.withParameters = hasKeys(values);
    return use;
  }

  // ---------- dialog ----------

  constructor() {
    const opener = document.activeElement;
    afterNextRender(() => this.dialog()?.nativeElement.focus());
    inject(DestroyRef).onDestroy(() => {
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus();
      }
    });
    inject(Router).events.pipe(filter(event => event instanceof NavigationStart), takeUntilDestroyed()).subscribe(() => this.close());
  }

  close(): void {
    this.generation.close();
  }

  /** A dialog below this one listens to the window: its keys stay here. */
  keyDown(event: KeyboardEvent): void {
    event.stopPropagation();
    if (event.key === 'Escape') {
      this.close();
    }
  }
}
