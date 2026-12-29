import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { isGraphicKind } from '../../models/templateLibrary';
import { ALL_USER_TEMPLATE_TYPES, USER_TEMPLATE_TYPES, UserTemplate, UserTemplateSummary, userTemplateTypeLabel } from '../../models/userTemplate';
import { GraphicGenerationService } from '../../services/graphic-generation.service';
import { LibraryNewsService } from '../../services/library-news.service';
import { UserTemplateService } from '../../services/user-template.service';
import { GraphicThumbnailComponent } from './graphic-thumbnail.component';
import { MenuArtComponent } from '../menu-art/menu-art.component';

type Order = 'name' | 'newest' | 'oldest';

const byName = (a: UserTemplateSummary, b: UserTemplateSummary) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true });
const byDate = (a: UserTemplateSummary, b: UserTemplateSummary) => Date.parse(a.modification_date) - Date.parse(b.modification_date);
/** The same name cannot repeat, so it also decides between equal dates. */
const ORDERS: Readonly<Record<Order, (a: UserTemplateSummary, b: UserTemplateSummary) => number>> = {
  name: byName, newest: (a, b) => byDate(b, a) || byName(a, b), oldest: (a, b) => byDate(a, b) || byName(a, b)
};

/** The signed-in user's template library, and the start of a new template. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MenuArtComponent, DatePipe, GraphicThumbnailComponent, RouterLink],
  selector: 'app-my-templates',
  templateUrl: './my-templates.component.html'
})
export class MyTemplatesComponent {
  private readonly router = inject(Router);

  /** Null until loaded. */
  readonly templates = signal<readonly UserTemplateSummary[] | null>(null);
  readonly failed = signal(false);
  /** True while the type of a new template is being chosen. */
  readonly choosingType = signal(false);
  readonly types = USER_TEMPLATE_TYPES;
  readonly typeLabel = userTemplateTypeLabel;
  readonly filterTypes = ALL_USER_TEMPLATE_TYPES;
  readonly orders: readonly { order: Order; label: string }[] = [
    { order: 'name', label: 'Name' }, { order: 'newest', label: 'Modified, newest first' }, { order: 'oldest', label: 'Modified, oldest first' }
  ];
  /** The type shown; empty: all. */
  readonly type = signal('');
  readonly order = signal<Order>('name');
  readonly hideDisabled = signal(true);
  readonly shown = computed(() => (this.templates() ?? [])
    .filter(template => (this.type() === '' || template.template_type === this.type()) && (template.enabled || !this.hideDisabled()))
    .sort(ORDERS[this.order()]));
  /** The graphics with their bodies, by id, to draw them; the list has no bodies. */
  readonly graphics = signal<ReadonlyMap<string, UserTemplate>>(new Map());

  private readonly library = inject(UserTemplateService);
  private readonly news = inject(LibraryNewsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly generator = inject(GraphicGenerationService);
  /** Null until known. */
  readonly canGenerate = computed(() => this.generator.quota()?.available ?? null);

  constructor() {
    this.load();
    void this.generator.loadQuota();
  }

  private load(): void {
    this.library.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: templates => {
        this.templates.set(templates);
        this.loadGraphics(templates);
        void this.news.read('user_templates', templates.map(template => template.creation_date));
      },
      error: () => this.failed.set(true)
    });
  }

  /** Without them the list works the same, with no previews. */
  private loadGraphics(templates: readonly UserTemplateSummary[]): void {
    const ids = templates.filter(template => isGraphicKind(template.template_type)).map(template => template._id);
    if (ids.length > 0) {
      this.library.byIds(ids).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: graphics => this.graphics.set(new Map(graphics.map(graphic => [graphic._id, graphic]))),
        error: () => undefined
      });
    }
  }

  setOrder(value: string): void {
    this.order.set(this.orders.find(({ order }) => order === value)?.order ?? 'name');
  }

  generate(): void {
    this.generator.open({ accepted: () => this.load() });
  }

  create(type: string): void {
    void this.router.navigate(['/templates/mine/new'], { queryParams: { type } });
  }
}
