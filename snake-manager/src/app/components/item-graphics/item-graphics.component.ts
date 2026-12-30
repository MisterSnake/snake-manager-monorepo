import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { resolveAt } from '../../engine/template-preview';
import { FruitData } from '../../models/FruitData';
import { EntityGraphics, GraphicRole, InheritedGraphic } from '../../models/sectionGraphics';
import { JsonObject, asRecord, hasKeys } from '../../utils';
import { AdventureContext } from '../../variables/adventure-context';
import { GraphicEditing } from '../graphic-slot/graphic-editing';
import { GraphicSlotComponent } from '../graphic-slot/graphic-slot.component';
import { SectionContext } from '../section-parameters/section-context';

const ROLES = [
  { role: 'entity', kind: 'graphic_item', place: 'item.entity', label: 'Graphic' },
  { role: 'on_eat', kind: 'graphic_effect', place: 'item.on_eat', label: 'Effect when eaten' }
] as const;

/**
 * An item's own graphic and its effect when eaten, edited in place. In the item dialog, a role left empty shows what
 * applies: the graphic of the item's templates, else the section's default for items.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GraphicSlotComponent],
  providers: [GraphicEditing],
  selector: 'app-item-graphics',
  template: `
    <div class="item-graphics form-block">
      <h6><span class="fas fa-palette" aria-hidden="true"></span>Look</h6>
      @for (place of roles; track place.role) {
        <app-graphic-slot class="d-block" [attr.data-param-field]="paramField(place.role)" [slot]="fruit().graphic.slot(place.role)" [kind]="place.kind" [place]="place.place"
          [label]="place.label" [paramField]="paramField(place.role)" [key]="key() + '_graphic_' + place.role" [inherited]="inherited()[place.role] ?? null"
          [emptyText]="ofTemplate() ? 'Not chosen: the item or its map decides' : 'Game default'" (changed)="edited()"></app-graphic-slot>
      }
    </div>`
})
export class ItemGraphicsComponent {
  readonly fruit = input.required<FruitData>();
  readonly key = input.required<string>();
  /** A Fruit template's body: what applies depends on where the template is used. */
  readonly ofTemplate = input(false);
  /** The item's template uses alone, as saved; null: it uses none. */
  readonly bases = input<JsonObject | null>(null);
  readonly changed = output<void>();

  readonly roles = ROLES;
  private readonly adventure = inject(AdventureContext, { optional: true });
  private readonly section = inject(SectionContext, { optional: true });
  private readonly revision = signal(0);
  /** The graphics its templates give it, as the engine resolves them. */
  private readonly fromBases = signal<EntityGraphics | null>(null);
  private runs = 0;

  readonly inherited = computed((): Readonly<Partial<Record<GraphicRole, InheritedGraphic | null>>> => {
    this.revision();
    if (this.ofTemplate()) {
      return {};
    }
    const applying = this.section?.itemGraphics() ?? null;
    // any graphic of its own replaces the one of its templates as a whole
    const bases = hasKeys(this.fruit().graphic.entries('graphic')) ? null : this.fromBases();
    return Object.fromEntries(ROLES.map(({ role }) => {
      const value = bases?.slot(role).getSnakeParams();
      return [role, value === undefined ? applying?.inherited(role) ?? null
        : { source: "the item's template", value: applying === null ? value : applying.named(value) }];
    }));
  });

  constructor() {
    // saving the section keeps an open adjustment, as Ok; a draft for a test leaves it open
    const editing = inject(GraphicEditing);
    const finish = () => { if (this.section?.draft === null) { editing.current()?.finish(); } };
    this.section?.beforeSave.add(finish);
    inject(DestroyRef).onDestroy(() => this.section?.beforeSave.delete(finish));
    effect(() => {
      const bases = this.bases();
      const place = this.section?.place() ?? { mapIndex: null, device: 'general' as const };
      this.adventure?.expanded();
      untracked(() => void this.resolve(bases, place));
    });
  }

  private async resolve(bases: JsonObject | null, place: Parameters<typeof resolveAt>[2]): Promise<void> {
    const run = ++this.runs;
    const tools = bases === null ? null : await this.adventure?.tools() ?? null;
    const source = tools === null ? null : await this.adventure?.resolvable(bases) ?? null;
    if (run !== this.runs) {
      return;
    }
    let graphics: EntityGraphics | null = null;
    if (tools !== null && source !== null) {
      try {
        graphics = EntityGraphics.ofItem(asRecord(resolveAt(source.configuration, source.value, place, tools)[0]?.value)['graphic']);
      } catch {
        // unresolved: what the section gives is shown
      }
    }
    this.fromBases.set(graphics);
  }

  /** The place of a role in the saved item; one saved in the short form has none for each role. */
  paramField(role: GraphicRole): string | null {
    this.revision();
    return this.fruit().graphic.short ? null : `graphic.${role}`;
  }

  edited(): void {
    this.revision.update(n => n + 1);
    this.changed.emit();
  }
}
