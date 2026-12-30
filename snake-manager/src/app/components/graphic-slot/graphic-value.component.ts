import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { GraphicPreviewComponent } from '../graphic-preview/graphic-preview.component';
import { injectGraphicVariables } from '../graphic-view/graphic-variables';
import type { LugarGrafica } from '../../engine/snake-engine';
import { DefaultGraphicPlace, defaultGraphicSettings, drawnPlace } from '../../models/defaultGraphic';
import { DefaultGraphicComponent } from './default-graphic.component';
import { injectGraphicContent } from './graphic-content';

/** What the game's own graphic is drawn as when only the type of the graphic is known. */
const PLACES: Readonly<Record<string, LugarGrafica>> = {
  graphic_snake_head: 'snake.head', graphic_snake_body: 'snake.body', graphic_item: 'item.entity', graphic_enemy: 'normal_enemy.entity', graphic_wall: 'walls.entity'
};
/** The side of the game's own graphic when it is not small. */
const LARGE = 120;

/** The preview of a graphic's value: a template use with its parameters, a definition, or the game's own graphic with its settings. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DefaultGraphicComponent, GraphicPreviewComponent],
  selector: 'app-graphic-value',
  template: `
    @if (settings(); as own) {
      @if (drawn(); as place) {
        <app-default-graphic [place]="place" [settings]="own" [size]="compact() ? size() : large" [label]="label()"></app-default-graphic>
      }
    } @else if (content(); as graphic) {
      @if (variables(); as known) {
        <app-graphic-preview [kind]="kind()" [body]="graphic.body" [inner]="graphic.inner" [values]="graphic.values" [variables]="known.values"
          [compact]="compact()" [size]="size()" [label]="label()" [key]="key()"></app-graphic-preview>
      }
    } @else if (content() === null) {
      <span class="small text-body-secondary graphic-unknown" title="It cannot be shown here.">{{compact() ? '—' : 'This graphic cannot be shown here. It is saved unchanged.'}}</span>
    }`
})
export class GraphicValueComponent {
  readonly kind = input.required<string>();
  readonly value = input.required<unknown>();
  /** Where it is used, which says what the game's own graphic is; null: told by its type. */
  readonly place = input<LugarGrafica | DefaultGraphicPlace | null>(null);
  readonly label = input('Preview of the graphic');
  /** Small and alone, for a row. */
  readonly compact = input(true);
  /** The side of a small one, in pixels. */
  readonly size = input(40);
  readonly key = input('graphic');
  readonly large = LARGE;
  readonly settings = computed(() => defaultGraphicSettings(this.value()));
  readonly drawn = computed(() => {
    const place = this.place();
    return place === null ? PLACES[this.kind()] ?? null : drawnPlace(place);
  });
  readonly content = injectGraphicContent(() => this.value(), () => this.kind());
  readonly variables = injectGraphicVariables();
}
