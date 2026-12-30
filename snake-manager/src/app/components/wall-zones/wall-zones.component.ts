import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { InheritedGraphics, SectionGraphics, WallZone, ZoneRange, namedGraphic } from '../../models/sectionGraphics';
import { GraphicEditing } from '../graphic-slot/graphic-editing';
import { GraphicSlotComponent } from '../graphic-slot/graphic-slot.component';
import { GraphicValueComponent } from '../graphic-slot/graphic-value.component';
import { SectionContext } from '../section-parameters/section-context';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';

const AXES = [
  { axis: 'x', label: 'Columns', all: 'All columns' },
  { axis: 'y', label: 'Rows', all: 'All rows' }
] as const;
type Axis = typeof AXES[number]['axis'];

/**
 * A section's wall zones, in order (a later one wins where they overlap): columns, rows, a wall graphic and a crash
 * effect. A section with none shows, read-only, those it inherits, which can be copied to change them. While it is
 * open the board outlines its zones, and a zone can be marked by dragging on it. Edits the graphics in place.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GraphicSlotComponent, GraphicValueComponent, TemplatedBadgeComponent],
  selector: 'app-wall-zones',
  templateUrl: './wall-zones.component.html'
})
export class WallZonesComponent {
  readonly graphics = input.required<SectionGraphics>();
  readonly key = input.required<string>();
  /** The sections that count while this one has no zones, with templates applied where the engine is available. */
  readonly inherited = input<readonly InheritedGraphics[]>([]);
  /** The same sections as saved, to copy their zones. */
  readonly copied = input<readonly SectionGraphics[]>([]);
  readonly changed = output<void>();

  readonly axes = AXES;
  private readonly section = inject(SectionContext, { optional: true });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** Bumped on every edit (the zones are edited in place). */
  private readonly revision = signal(0);
  readonly zones = computed(() => { this.revision(); return [...this.graphics().zones]; });
  readonly kept = computed(() => { this.revision(); return this.graphics().keptZones; });
  readonly board = computed(() => this.section?.board() ?? null);
  private readonly editing = inject(GraphicEditing, { optional: true });
  /** Why the zones cannot be changed now: a graphic of the section, maybe of a zone, is being edited; null: they can. */
  readonly blocked = computed(() => this.editing?.reason() ?? null);
  /** The zone being marked on the board. */
  readonly marking = signal<WallZone | null>(null);

  /** The zones that apply while the section has none. */
  readonly inheritedZones = computed(() => {
    const found = this.inherited().find(({ graphics }) => graphics.zones.length > 0);
    if (found === undefined) {
      return null;
    }
    const sections = [this.graphics(), ...this.inherited().map(({ graphics }) => graphics)];
    return {
      source: found.source, all: found.graphics.zones,
      zones: found.graphics.zones.map(zone => ({
        place: this.describe(zone),
        graphic: namedGraphic(zone.entity.getSnakeParams(), sections), effect: namedGraphic(zone.crash.getSnakeParams(), sections)
      }))
    };
  });

  constructor() {
    effect(() => {
      const zones = this.zones();
      const shown = zones.length > 0 ? zones : this.inheritedZones()?.all ?? [];
      untracked(() => {
        this.section?.shownZones.set(shown);
        // a Cancel replaces the zones
        const marking = this.marking();
        if (marking !== null && !zones.includes(marking)) {
          this.stopMarking();
        }
      });
    });
    effect(() => {
      if (this.blocked() !== null) {
        untracked(() => this.stopMarking());
      }
    });
    inject(DestroyRef).onDestroy(() => {
      this.section?.shownZones.set([]);
      this.stopMarking();
    });
  }

  rangeOf(zone: WallZone, axis: Axis): ZoneRange {
    this.revision();
    return zone[axis];
  }

  /** A zone's place in words: "column 0, rows 2 to 5". */
  private describe(zone: WallZone): string {
    if (!zone.readable) {
      return 'a zone the editor cannot read';
    }
    const words = ({ from, to, kept }: ZoneRange, one: string, many: string) => kept !== undefined ? `calculated ${many}`
      : from === null && to === null ? `all ${many}` : from === to ? `${one} ${from}` : `${many} ${from ?? 0} to ${to ?? 'the last'}`;
    return `${words(zone.x, 'column', 'columns')}, ${words(zone.y, 'row', 'rows')}`;
  }

  /** The zone covers no cell of the board drawn here. */
  outside(zone: WallZone): boolean {
    this.revision();
    const board = this.board();
    return board !== null && zone.outside(board.columns, board.rows);
  }

  incomplete(zone: WallZone): boolean {
    this.revision();
    return !zone.complete;
  }

  add(): void {
    this.graphics().zones.push(new WallZone());
    this.edited();
  }

  /** Copies the inherited zones, as they are saved where they come from. */
  customize(): void {
    const source = this.copied().find(graphics => graphics.zones.length > 0);
    const zones = source?.zones ?? this.inheritedZones()?.all ?? [];
    this.graphics().zones = zones.map(zone => WallZone.from(zone.getSnakeParams()));
    this.edited();
  }

  remove(index: number): void {
    this.graphics().zones.splice(index, 1);
    this.edited();
  }

  /** Moves a zone earlier (-1) or later (1). */
  move(index: number, delta: number): void {
    const zones = this.graphics().zones;
    const target = index + delta;
    if (target >= 0 && target < zones.length) {
      [zones[index], zones[target]] = [zones[target], zones[index]];
      this.edited();
    }
  }

  /** Every column or row, or one to start from. */
  setAll(zone: WallZone, axis: Axis, all: boolean): void {
    zone[axis] = all ? new ZoneRange() : ZoneRange.from(0);
    this.edited();
  }

  /** An end of a range; empty reaches the board's. One left on its own keeps the axis limited. */
  setEnd(zone: WallZone, axis: Axis, end: 'from' | 'to', input: HTMLInputElement): void {
    const range = zone[axis];
    const value = input.value.trim() === '' ? null : Math.max(0, Math.floor(Number(input.value)));
    const other = end === 'from' ? range.to : range.from;
    if ((value === null && other === null) || Number.isNaN(value)) {
      input.value = String(range[end] ?? '');
      return;
    }
    range[end] = value;
    // written here too: the view does not refresh it when the end already had that value
    input.value = String(value ?? '');
    if (range.from !== null && range.to !== null && range.from > range.to) {
      // the end just typed counts
      range.from = range.to = value;
    }
    this.edited();
  }

  clearKept(): void {
    this.graphics().keptZones = undefined;
    this.edited();
  }

  toggleMarking(zone: WallZone): void {
    if (this.marking() === zone) {
      this.stopMarking();
      return;
    }
    this.marking.set(zone);
    this.section?.zoneMarking.set({
      name: () => `Zone ${this.zones().indexOf(zone) + 1}`,
      place: () => { this.revision(); return this.describe(zone); },
      mark: cells => {
        zone.x = ZoneRange.from({ from: cells.fromJ, to: cells.toJ });
        zone.y = ZoneRange.from({ from: cells.fromI, to: cells.toI });
        this.edited();
      },
      stop: () => {
        const index = this.zones().indexOf(zone);
        this.stopMarking();
        // back to the zone, to choose its graphic
        this.host.nativeElement.querySelectorAll('.wall-zone')[index]?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
      }
    });
  }

  private stopMarking(): void {
    if (this.marking() !== null) {
      this.marking.set(null);
      this.section?.zoneMarking.set(null);
    }
  }

  edited(): void {
    this.revision.update(n => n + 1);
    this.changed.emit();
  }
}
