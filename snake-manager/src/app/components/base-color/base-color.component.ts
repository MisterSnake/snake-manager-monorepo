import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { JsonObject, containsEngineExpression, num } from 'src/app/utils';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';

const CHANNELS = ['red', 'green', 'blue'] as const;
/** The colour a newly switched-on setting starts with. */
export const DEFAULT_BASE_COLOR = '#969696';

/** `{red, green, blue}` as `#rrggbb`; a missing channel is 0, as the game reads it. */
export function toHex(color: JsonObject): string {
  return '#' + CHANNELS.map(channel => Math.round(Math.min(255, Math.max(0, num(color[channel]) ?? 0))).toString(16).padStart(2, '0')).join('');
}

/** The colour object with the channels of `#rrggbb`, keeping its other keys. */
export function fromHex(hex: string, color: JsonObject = {}): JsonObject {
  return { ...color, ...Object.fromEntries(CHANNELS.map((channel, i) => [channel, parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)])) };
}

/** A section's `base_color`: a switch and a colour picker. A colour with a calculated channel is shown read-only. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TemplatedBadgeComponent],
  selector: 'app-base-color',
  template: `
    <div class="mb-3 row base-color">
      @let color = value();
      @if (color !== null && calculated()) {
        <div class="col-sm-3">Base colour:</div>
        <div class="col-sm-8"><app-templated-badge [value]="color" [clearable]="true" (cleared)="valueChange.emit(null)"></app-templated-badge></div>
      } @else {
        <div class="col-sm-3">
          <div class="form-check form-switch">
            <input type="checkbox" class="form-check-input" #defineInput id="define_base_color_{{key()}}" [checked]="color !== null"
              (change)="setDefined(defineInput.checked)">
            <label class="form-check-label" for="define_base_color_{{key()}}">Base colour:</label>
          </div>
        </div>
        <div class="col-sm-4">
          @if (color !== null) {
            <input type="color" class="form-control form-control-color" #colorInput id="base_color_{{key()}}" aria-label="Base colour"
              [value]="hex()" (input)="pick(colorInput.value)">
          } @else {
            <span class="d-inline-block">Not defined: the game decides</span>
          }
        </div>
      }
    </div>`
})
export class BaseColorComponent {
  readonly value = input.required<JsonObject | null>();
  readonly key = input.required<string>();
  readonly valueChange = output<JsonObject | null>();

  readonly calculated = computed(() => containsEngineExpression(this.value()));
  readonly hex = computed(() => toHex(this.value() ?? {}));

  setDefined(defined: boolean): void {
    this.valueChange.emit(defined ? fromHex(DEFAULT_BASE_COLOR) : null);
  }

  pick(hex: string): void {
    this.valueChange.emit(fromHex(hex, this.value() ?? {}));
  }
}
