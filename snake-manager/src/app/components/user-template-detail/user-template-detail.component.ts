import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, HostListener, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, CanDeactivateFn, Router, RouterLink } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { EMPTY, Observable, catchError, combineLatest, switchMap } from 'rxjs';
import { ConfigurationTools, EngineLoaderService } from '../../engine/engine-loader.service';
import { SchemaProblem } from '../../engine/schema-validator';
import { TemplateDefinition, initialTemplateBody } from '../../models/templateLibrary';
import { USER_TEMPLATE_TYPES, UserTemplate, UserTemplateType, userTemplateTypeLabel } from '../../models/userTemplate';
import { UserTemplateService } from '../../services/user-template.service';
import { publicTemplateOptions, userTemplateOptions } from '../../variables/template-registry';
import { PublicTemplateService } from '../../services/public-template.service';
import { PublishTemplateComponent, Replacement } from '../publish-template/publish-template.component';
import { collectPublicReferences, replacePublicReferences } from '../../models/templateUse';
import { SectionContext } from '../section-parameters/section-context';
import { TemplateDefinitionEditorComponent } from '../template-definition-editor/template-definition-editor.component';

/** Asks before leaving a template with unsaved changes. */
export const confirmLeaveTemplate: CanDeactivateFn<UserTemplateDetailComponent> = component => component.canLeave();

/** One template of the library (or a new one of the type in `?type=`): name, description, body, enabled. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TemplateDefinitionEditorComponent, PublishTemplateComponent],
  providers: [SectionContext],
  selector: 'app-user-template-detail',
  templateUrl: './user-template-detail.component.html'
})
export class UserTemplateDetailComponent {
  private readonly library = inject(UserTemplateService);
  private readonly router = inject(Router);
  private readonly toastr = inject(ToastrService);
  private readonly context = inject(SectionContext);
  private readonly publicTemplates = inject(PublicTemplateService);

  /** The template as saved; null for a new one. */
  readonly saved = signal<UserTemplate | null>(null);
  /** The working copy of the body; null until loaded. */
  readonly definition = signal<TemplateDefinition | null>(null);
  readonly name = signal('');
  private readonly publishing = viewChild(PublishTemplateComponent);
  readonly description = signal('');
  readonly failed = signal(false);
  readonly saving = signal(false);
  /** Bumped on every edit of the body (edited in place). */
  private readonly bodyEdits = signal(0);
  private readonly tools = signal<ConfigurationTools | null>(null);
  /** The body as last loaded or saved, to tell whether there is something to save. */
  private readonly savedBody = signal('');

  readonly bodyChanged = computed(() => {
    this.bodyEdits();
    const definition = this.definition();
    return definition !== null && JSON.stringify(definition.value) !== this.savedBody();
  });
  readonly dirty = computed(() => {
    const saved = this.saved();
    return this.bodyChanged() || this.name().trim() !== (saved?.name ?? '') || this.description() !== (saved?.description ?? '');
  });

  /** What the engine would reject in the body (with engine 1.3.0 or later). */
  readonly problems = computed((): SchemaProblem[] => {
    this.bodyEdits();
    const definition = this.definition();
    const tools = this.tools();
    return definition?.kind && tools !== null ? tools.validator.validate(definition.kind, definition.value, { partial: true }) : [];
  });

  constructor() {
    const route = inject(ActivatedRoute);
    combineLatest([route.paramMap, route.queryParamMap]).pipe(
      switchMap(([params, query]): Observable<UserTemplate> => {
        this.failed.set(false);
        const id = params.get('id');
        if (id !== null) {
          return this.library.get(id).pipe(catchError(() => {
            this.failed.set(true);
            return EMPTY;
          }));
        }
        const type = USER_TEMPLATE_TYPES.find(t => t.type === query.get('type'))?.type;
        if (type === undefined) {
          void this.router.navigate(['/templates/mine']);
        } else {
          this.start(type);
        }
        return EMPTY;
      }),
      takeUntilDestroyed()
    ).subscribe(template => this.show(template));

    // the library templates the body can use: the enabled ones (not itself), and the public ones it uses or were picked
    const used = computed(() => new Set(collectPublicReferences(this.saved()?.template)));
    effect(() => {
      const ids = used();
      untracked(() => void this.publicTemplates.ensure(ids));
    });
    effect(() => {
      const own = this.saved()?._id;
      const options = [
        ...publicTemplateOptions(this.publicTemplates.known(), used(), this.context.pickedPublic()),
        ...userTemplateOptions(this.library.templates(), new Set()).filter(option => option.name !== own)
      ];
      untracked(() => this.context.templateOptions.set(options));
    });
    void this.library.ensureLoaded().catch(() => this.toastr.warning('Your other templates could not be loaded.'));
    void inject(EngineLoaderService).loadConfigurationTools().then(tools => this.tools.set(tools));
  }

  typeLabel(kind: string | null): string {
    return userTemplateTypeLabel(kind as UserTemplateType);
  }

  private start(type: UserTemplateType): void {
    this.saved.set(null);
    this.name.set('');
    this.description.set('');
    this.edit(type, initialTemplateBody(type));
  }

  private show(template: UserTemplate): void {
    this.saved.set(template);
    this.name.set(template.name);
    this.description.set(template.description);
    this.edit(template.template_type, template.template);
  }

  private edit(type: UserTemplateType, body: unknown): void {
    this.definition.set(TemplateDefinition.create('', type, body));
    this.savedBody.set(JSON.stringify(body));
    this.bodyEdits.update(n => n + 1);
  }

  edited(): void {
    this.bodyEdits.update(n => n + 1);
  }

  save(): void {
    const definition = this.definition();
    const name = this.name().trim();
    if (definition === null || definition.kind === null || name === '') {
      return;
    }
    const saved = this.saved();
    const content = { name, description: this.description() };
    const body = definition.value;
    const request = saved === null
      ? this.library.create({ ...content, template_type: definition.kind as UserTemplateType, template: body })
      : this.library.update(saved._id, { ...content, ...(this.bodyChanged() ? { template: body } : {}) });
    this.saving.set(true);
    request.subscribe({
      next: template => {
        this.saving.set(false);
        // the editors keep their state: only what "saved" means changes
        this.saved.set(template);
        this.name.set(template.name);
        this.savedBody.set(JSON.stringify(body));
        this.bodyEdits.update(n => n + 1);
        this.toastr.success('Template saved.');
        if (saved === null) {
          void this.router.navigate(['/templates/mine', template._id], { replaceUrl: true });
        }
      },
      error: (error: unknown) => {
        if (this.publishing()?.offerReplacement(error)) {
          this.saving.set(false);
        } else {
          this.fail(error);
        }
      }
    });
  }

  /** A publication only changes what the API keeps about it: the editors keep their state. */
  published(template: UserTemplate): void {
    this.saved.set(template);
  }

  /** Points the body's uses of a public template at another version; it is then saved as any edit. */
  replacePublic({ from, to }: Replacement): void {
    const definition = this.definition();
    if (definition === null) {
      return;
    }
    const { value, count } = replacePublicReferences(definition.value, from, to);
    if (count === 0) {
      this.toastr.warning('It is used by another of your templates that this one uses. Change it there.');
      return;
    }
    this.definition.set(TemplateDefinition.create('', definition.kind ?? '', value));
    this.bodyEdits.update(n => n + 1);
  }

  setEnabled(enabled: boolean): void {
    const saved = this.saved();
    if (saved === null) {
      return;
    }
    this.library.update(saved._id, { enabled }).subscribe({
      next: template => this.saved.set(template),
      error: (error: unknown) => this.fail(error)
    });
  }

  private fail(error: unknown): void {
    this.saving.set(false);
    const message = error instanceof HttpErrorResponse ? (error.error as { message?: string } | null)?.message : undefined;
    this.toastr.error(message ?? 'Your changes could not be saved. Please try again.', 'Save failed');
  }

  /** True when there is nothing to lose, or the user accepts losing it. */
  canLeave(): boolean {
    return !this.dirty() || confirm('Leave without saving your changes to this template?');
  }

  @HostListener('window:beforeunload', ['$event'])
  warnBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.dirty()) {
      event.preventDefault();
    }
  }
}
