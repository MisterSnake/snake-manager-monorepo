import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import type { LugarGrafica } from '../../engine/snake-engine';
import {
  EFFECT_PLACES, ELEMENT_PLACES, GraphicPlace, GraphicSlot, InheritedGraphic, InheritedGraphics, SectionGraphics, inheritedGraphic
} from '../../models/sectionGraphics';
import { STYLE_GROUPS } from '../../models/graphicStyles';
import { TemplateUse } from '../../models/templateUse';
import { StyleSettingsComponent } from '../graphic-styles/style-settings.component';
import { GraphicEditing } from '../graphic-slot/graphic-editing';
import { GraphicSlotComponent } from '../graphic-slot/graphic-slot.component';
import { MenuArtComponent, MenuPicture } from '../menu-art/menu-art.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { WallZonesComponent } from '../wall-zones/wall-zones.component';

type Group = 'elements' | 'effects' | 'walls';

/**
 * The graphics of a section, in groups that open apart: its elements, its walls (all of them, then the zones)
 * and its effects. Edits the graphics in place; a group is rendered while it is open, so closed ones draw nothing.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MenuArtComponent, GraphicSlotComponent, StyleSettingsComponent, TemplatedBadgeComponent, WallZonesComponent],
  selector: 'app-section-graphics',
  styles: `.wall-settings { display: grid; flex: 1 1 18rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: 0.75rem; align-items: start; }`,
  template: `
    @if (keptDefaults() !== undefined) {
      <div class="mb-2">Graphics: <app-templated-badge [value]="keptDefaults()" [graphic]="true" [clearable]="true" (cleared)="clearKept()"></app-templated-badge></div>
    }
      @for (group of shownGroups(); track group.key) {
        <div class="graphics-group mb-2" [attr.data-group]="group.key">
          <button type="button" class="graphics-group-header" id="{{key()}}_{{group.key}}Toggle"
            [attr.aria-expanded]="open()[group.key]" (click)="toggle(group.key)">
            <app-menu-art [name]="group.art"></app-menu-art>
            <span class="group-name">{{group.label}}</span>
            <span class="group-summary">{{summary(group)}}</span>
            <span class="fas toggle-arrow" [class]="open()[group.key] ? 'fa-chevron-up' : 'fa-chevron-down'" aria-hidden="true"></span>
          </button>
          @if (open()[group.key]) {
            <div class="graphics-group-body">
              @for (place of group.places; track place.label) {
                <app-graphic-slot class="d-block" [attr.data-param-field]="paramField(place)" [slot]="graphics().slot(place)" [kind]="place.kind" [place]="defaultPlace(place)" [label]="place.label" [note]="place.note ?? null"
                  [key]="key() + '_' + place.entity + '_' + place.role" [inherited]="inheritedAt(place)" [emptyText]="emptyText()"
                  [paramField]="paramField(place)" [pairKind]="pairOf(place)?.kind ?? null" (pairChosen)="choosePair(place, $event)" 
                  [settingsPanel]="isWalls(place) ? wallSettings : null" [panelSet]="isWalls(place) && wallsSet()" [panelCopy]="isWalls(place) ? copyWalls : null" (panelCleared)="graphics().styles.unsetGroup('walls')" (changed)="edited()"></app-graphic-slot>
              }
              @if (group.key === 'walls') {
                <h6 class="mt-3">Zones</h6>
                <app-wall-zones [graphics]="graphics()" [key]="key() + '_zone'" [inherited]="inherited()" [copied]="copied()" (changed)="edited()"></app-wall-zones>
              }
            </div>
          }
        </div>
      }
    <ng-template #wallSettings>
      <div class="wall-settings">
        <p class="small text-body-secondary mb-0" style="grid-column: 1 / -1">{{wallsAbout}}</p>
        <app-style-settings group="walls" [styles]="graphics().styles" [key]="key() + '_styles'" [inherited]="inheritedStyles()" [emptyText]="emptySetting()"
          (changed)="wallsAdjusted()"></app-style-settings>
      </div>
    </ng-template>`
})
export class SectionGraphicsComponent {
  readonly graphics = input.required<SectionGraphics>();
  readonly key = input.required<string>();
  /** The sections that count where this one sets nothing, with templates applied where the engine is available. */
  readonly inherited = input<readonly InheritedGraphics[]>([]);
  /** The same sections as saved, whose zones can be copied. */
  readonly copied = input<readonly SectionGraphics[]>([]);
  /** Changes with each edit of the same graphics made elsewhere. */
  readonly edits = input(0);
  /** What an empty place with nothing to inherit says. */
  readonly emptyText = input('Game default');
  readonly changed = output<void>();

  readonly groups: readonly { key: Group; label: string; art: MenuPicture; places: readonly GraphicPlace[] }[] = [
    { key: 'elements', label: 'Elements', art: 'graphic-elements', places: ELEMENT_PLACES.filter(({ entity }) => entity !== 'walls') },
    { key: 'walls', label: 'Walls', art: 'graphic-walls', places: ELEMENT_PLACES.filter(({ entity }) => entity === 'walls') },
    { key: 'effects', label: 'Effects', art: 'graphic-effects', places: EFFECT_PLACES }
  ];
  readonly open = signal<Readonly<Record<Group, boolean>>>({ elements: false, effects: false, walls: false });
  private readonly revision = signal(0);
  readonly keptDefaults = computed(() => { this.revision(); return this.graphics().keptDefaults; });
  /** Without readable default graphics there is nothing to edit here. */
  readonly shownGroups = computed(() => this.keptDefaults() === undefined ? this.groups : []);
  /** A new list after each edit: the walls and the beveled blocks, edited apart, show each other's changes. */
  readonly inheritedStyles = computed(() => { this.revision(); this.edits(); return this.inherited().map(({ source, graphics }) => ({ source, styles: graphics.styles })); });
  /** What a setting that is off, with nothing to inherit, says. */
  readonly emptySetting = computed(() => this.emptyText() === 'Game default' ? 'The game decides' : this.emptyText());

  readonly wallsAbout = STYLE_GROUPS.find(({ key }) => key === 'walls')!.about;
  readonly wallsSet = computed(() => { this.revision(); return this.graphics().styles.countOf('walls') > 0; });
  /** What Cancel puts back in the settings of all the walls. */
  readonly copyWalls = () => this.graphics().styles.copyGroup('walls');
  private readonly editing = inject(GraphicEditing, { optional: true });

  toggle(group: Group): void {
    this.open.update(open => ({ ...open, [group]: !open[group] }));
  }

  /** All the walls: their settings are the style of the walls, not the slot's. */
  isWalls({ entity, role }: GraphicPlace): boolean {
    return entity === 'walls' && role === 'entity';
  }

  summary(group: { key: Group; places: readonly GraphicPlace[] }): string {
    this.revision();
    const graphics = this.graphics();
    const names = group.places.filter(place => graphics.slot(place).isSet || this.isWalls(place) && this.wallsSet()).map(place => place.label);
    const count = graphics.zones.length;
    if (group.key === 'walls' && (graphics.keptZones !== undefined || count > 0)) {
      names.push(graphics.keptZones !== undefined ? 'zones saved unchanged' : `${count} ${count === 1 ? 'zone' : 'zones'}`);
    }
    return names.length === 0 ? 'None set' : names.join(', ');
  }

  /** The place as the engine names it. */
  defaultPlace({ entity, role }: GraphicPlace): LugarGrafica {
    return `${entity}.${role}` as LugarGrafica;
  }

  inheritedAt(place: GraphicPlace): InheritedGraphic | null {
    this.revision();
    return inheritedGraphic(this.graphics(), this.inherited(), place);
  }

  /** The place of a role in the saved section; an element saved in the short form has none for each role. */
  paramField({ entity, role }: GraphicPlace): string | null {
    this.revision();
    return this.graphics().entities[entity].short ? null : `appearance.graphic_defaults.${entity}.${role}`;
  }

  /** The place that goes with it: the snake's head and body. */
  pairOf(place: GraphicPlace): GraphicPlace | null {
    return place.entity === 'snake' ? ELEMENT_PLACES.find(other => other.entity === 'snake' && other.role !== place.role) ?? null : null;
  }

  /** Uses, in the other place of the pair, the graphic generated with this one's. */
  choosePair(place: GraphicPlace, use: TemplateUse): void {
    const pair = this.pairOf(place);
    if (pair !== null) {
      // a new slot, so that its control reads it again
      const slot = new GraphicSlot();
      slot.choose(use);
      this.graphics().entities[pair.entity].slots[pair.role] = slot;
    }
  }

  clearKept(): void {
    this.graphics().keptDefaults = undefined;
    this.edited();
  }

  /** A setting of all the walls changed: part of their adjustment, though it is not in their slot. */
  wallsAdjusted(): void {
    if (this.editing === null) {
      this.edited();
    } else {
      this.editing.change(() => this.edited());
    }
  }

  edited(): void {
    this.revision.update(n => n + 1);
    this.changed.emit();
  }
}
