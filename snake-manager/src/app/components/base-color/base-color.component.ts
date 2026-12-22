import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { fieldMoment } from 'src/app/models/engineVariables';
import { JsonObject, containsEngineExpression, containsTemplateUse, num } from 'src/app/utils';
import { NumericValueComponent } from '../numeric-value/numeric-value.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';

const CHANNELS = ['red', 'green', 'blue'] as const;
type Channel = typeof CHANNELS[number];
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

/**
 * A section's `base_color`: a switch, a colour picker and the three channels, each a number or a calculation. The
 * picker is left out while a channel is a calculation. A colour with a template use is shown read-only.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NumericValueComponent, TemplatedBadgeComponent],
  selector: 'app-base-color',
  template: `
    <div class="mb-3 row base-color">
      @let color = value();
      @if (color !== null && templated()) {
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
            @if (!calculated()) {
              <input type="color" class="form-control form-control-color" #colorInput id="base_color_{{key()}}" aria-label="Base colour"
                [value]="hex()" (input)="pick(colorInput.value)">
            }
          } @else {
            <span class="d-inline-block">Not defined: the game decides</span>
          }
        </div>
        @if (color !== null) {
          <div class="col-sm-3"></div>
          <div class="col-sm-8 base-color-channels">
            @for (channel of channels; track channel.key) {
              <div class="mb-2 d-flex align-items-start gap-2">
                <label class="col-form-label-sm" style="min-width: 3.5rem" for="base_color_{{channel.key}}_{{key()}}_number">{{channel.label}}</label>
                <app-numeric-value [value]="color[channel.key] ?? 0" [moment]="moment" [key]="'base_color_' + channel.key + '_' + key()"
                  [label]="channel.label" [revision]="revision()" (valueChange)="setChannel(channel.key, $event)">
                  <input type="number" class="form-control form-control-sm" id="base_color_{{channel.key}}_{{key()}}_number" min="0" max="255" step="1"
                    [attr.aria-label]="channel.label" [value]="channelNumber(channel.key)" (change)="setChannelNumber(channel.key, $any($event.target).value)">
                </app-numeric-value>
              </div>
            }
          </div>
        }
      }
    </div>`
})
export class BaseColorComponent {
  readonly value = input.required<JsonObject | null>();
  readonly key = input.required<string>();
  /** A new one reloads the channels (the host cancelled). */
  readonly revision = input<unknown>(null);
  readonly valueChange = output<JsonObject | null>();

  readonly channels = [{ key: 'red', label: 'Red' }, { key: 'green', label: 'Green' }, { key: 'blue', label: 'Blue' }] as const;
  readonly moment = fieldMoment('base_color');
  readonly templated = computed(() => containsTemplateUse(this.value()));
  readonly calculated = computed(() => containsEngineExpression(this.value()));
  readonly hex = computed(() => toHex(this.value() ?? {}));

  setDefined(defined: boolean): void {
    this.valueChange.emit(defined ? fromHex(DEFAULT_BASE_COLOR) : null);
  }

  channelNumber(channel: Channel): number {
    return num(this.value()?.[channel]) ?? 0;
  }

  /** A calculation, or null for going back to a number. */
  setChannel(channel: Channel, value: unknown): void {
    this.valueChange.emit({ ...this.value() ?? {}, [channel]: value ?? 0 });
  }

  setChannelNumber(channel: Channel, text: string): void {
    const value = Number(text);
    if (text.trim() !== '' && Number.isFinite(value)) {
      this.setChannel(channel, Math.round(Math.min(255, Math.max(0, value))));
    }
  }

  pick(hex: string): void {
    this.valueChange.emit(fromHex(hex, this.value() ?? {}));
  }
}
