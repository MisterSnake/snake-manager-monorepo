import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { LugarGrafica } from '../../engine/snake-engine';
import {
  EFFECT_PLACES, ELEMENT_PLACES, GraphicPlace, GraphicSlot, InheritedGraphic, InheritedGraphics, SectionGraphics, inheritedGraphic
} from '../../models/sectionGraphics';
import { STYLE_GROUPS } from '../../models/graphicStyles';
import { TemplateUse } from '../../models/templateUse';
import { GraphicStylesComponent } from '../graphic-styles/graphic-styles.component';
import { GraphicSlotComponent } from '../graphic-slot/graphic-slot.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';
import { WallZonesComponent } from '../wall-zones/wall-zones.component';

type Group = 'elements' | 'effects' | 'zones' | 'styles';

/**
 * The graphics of a section, in groups that open apart: its elements, its effects, its wall zones and its styles. Edits the
 * graphics in place; a group is rendered while it is open, so closed ones draw nothing.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GraphicSlotComponent, GraphicStylesComponent, TemplatedBadgeComponent, WallZonesComponent],
  selector: 'app-section-graphics',
  template: `
    @if (keptDefaults() !== undefined) {
      <div class="mb-2">Graphics: <app-templated-badge [value]="keptDefaults()" [graphic]="true" [clearable]="true" (cleared)="clearKept()"></app-templated-badge></div>
    }
      @for (group of shownGroups(); track group.key) {
        <div class="graphics-group mb-2" [attr.data-group]="group.key">
          <button type="button" class="btn btn-light w-100 text-start d-flex gap-2 align-items-center" id="{{key()}}_{{group.key}}Toggle"
            [attr.aria-expanded]="open()[group.key]" (click)="toggle(group.key)">
            <span>{{group.label}}</span>
            <span class="small text-body-secondary group-summary">{{summary(group)}}</span>
            <span class="ms-auto fas toggle-arrow" [class]="open()[group.key] ? 'fa-chevron-up' : 'fa-chevron-down'" aria-hidden="true"></span>
          </button>
          @if (open()[group.key]) {
            <div class="pt-2">
              @for (place of group.places; track place.label) {
                <app-graphic-slot class="d-block" [attr.data-param-field]="paramField(place)" [slot]="graphics().slot(place)" [kind]="place.kind" [place]="defaultPlace(place)" [label]="place.label"
                  [key]="key() + '_' + place.entity + '_' + place.role" [inherited]="inheritedAt(place)" [emptyText]="emptyText()"
                  [pairKind]="pairOf(place)?.kind ?? null" (pairChosen)="choosePair(place, $event)" (changed)="edited()"></app-graphic-slot>
              }
              @if (group.key === 'styles') {
                <app-graphic-styles [styles]="graphics().styles" [key]="key() + '_styles'" [inherited]="inheritedStyles()"
                  [emptyText]="emptyText() === 'Game default' ? 'The game decides' : emptyText()" (changed)="edited()"></app-graphic-styles>
              } @else if (group.key === 'zones') {
                <app-wall-zones [graphics]="graphics()" [key]="key() + '_zone'" [inherited]="inherited()" [copied]="copied()" (changed)="edited()"></app-wall-zones>
              }
            </div>
          }
        </div>
      }`
})
export class SectionGraphicsComponent {
  readonly graphics = input.required<SectionGraphics>();
  readonly key = input.required<string>();
  /** The sections that count where this one sets nothing, with templates applied where the engine is available. */
  readonly inherited = input<readonly InheritedGraphics[]>([]);
  /** The same sections as saved, whose zones can be copied. */
  readonly copied = input<readonly SectionGraphics[]>([]);
  /** What an empty place with nothing to inherit says. */
  readonly emptyText = input('Game default');
  readonly changed = output<void>();

  readonly groups: readonly { key: Group; label: string; places: readonly GraphicPlace[] }[] = [
    { key: 'elements', label: 'Elements', places: ELEMENT_PLACES },
    { key: 'effects', label: 'Effects', places: EFFECT_PLACES },
    { key: 'zones', label: 'Wall zones', places: [] },
    { key: 'styles', label: 'Styles', places: [] }
  ];
  readonly open = signal<Readonly<Record<Group, boolean>>>({ elements: false, effects: false, zones: false, styles: false });
  private readonly revision = signal(0);
  readonly keptDefaults = computed(() => { this.revision(); return this.graphics().keptDefaults; });
  /** Without readable default graphics only the styles, which are apart from them, can be edited. */
  readonly shownGroups = computed(() => this.keptDefaults() === undefined ? this.groups : this.groups.filter(({ key }) => key === 'styles'));
  readonly inheritedStyles = computed(() => this.inherited().map(({ source, graphics }) => ({ source, styles: graphics.styles })));

  toggle(group: Group): void {
    this.open.update(open => ({ ...open, [group]: !open[group] }));
  }

  summary(group: { key: Group; places: readonly GraphicPlace[] }): string {
    this.revision();
    const graphics = this.graphics();
    if (group.key === 'zones') {
      const count = graphics.zones.length;
      return graphics.keptZones !== undefined ? 'Saved unchanged' : count === 0 ? 'None set' : `${count} ${count === 1 ? 'zone' : 'zones'}`;
    }
    if (group.key === 'styles') {
      const parts = STYLE_GROUPS.filter(({ key }) => graphics.styles.countOf(key) > 0).map(({ label }) => label);
      return graphics.styles.whole !== undefined ? 'Saved unchanged' : parts.length === 0 ? 'None set' : parts.join(', ');
    }
    const names = group.places.filter(place => graphics.slot(place).isSet).map(place => place.label);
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

  edited(): void {
    this.revision.update(n => n + 1);
    this.changed.emit();
  }
}
