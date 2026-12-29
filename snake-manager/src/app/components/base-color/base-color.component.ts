import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { fieldMoment } from 'src/app/models/engineVariables';
import { JsonObject, containsEngineExpression, containsTemplateUse, num } from 'src/app/utils';
import { NumericValueComponent } from '../numeric-value/numeric-value.component';
import { fromHex, toHex } from './hex';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';

type Channel = 'red' | 'green' | 'blue';
/** The colour a newly switched-on setting starts with. */
export const DEFAULT_BASE_COLOR = '#969696';

/**
 * A colour of a section (`base_color` or `background_base_color`): a switch, a colour picker and the three channels, each a number or a calculation. The
 * picker is left out while a channel is a calculation. A colour with a template use is shown read-only.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NumericValueComponent, TemplatedBadgeComponent],
  selector: 'app-base-color',
  template: `
    <div class="mb-3 row graphics-field base-color">
      @let color = value();
      @if (color !== null && templated()) {
        <div class="col-sm-3">{{label()}}</div>
        <div class="col-sm-8"><app-templated-badge [value]="color" [clearable]="true" (cleared)="valueChange.emit(null)"></app-templated-badge></div>
      } @else {
        <div class="col-sm-3">
          <div class="form-check form-switch">
            <input type="checkbox" class="form-check-input" #defineInput id="define_{{field()}}_{{key()}}" [checked]="color !== null"
              (change)="setDefined(defineInput.checked)">
            <label class="form-check-label" for="define_{{field()}}_{{key()}}">{{label()}}</label>
          </div>
        </div>
        <div class="col-sm-4">
          @if (color !== null) {
            @if (!calculated()) {
              <input type="color" class="form-control form-control-color" #colorInput id="{{field()}}_{{key()}}" [attr.aria-label]="label()"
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
                <label class="col-form-label-sm" style="min-width: 3.5rem" for="{{field()}}_{{channel.key}}_{{key()}}_number">{{channel.label}}</label>
                <app-numeric-value [value]="color[channel.key] ?? 0" [moment]="moment" [key]="field() + '_' + channel.key + '_' + key()"
                  [label]="channel.label" [revision]="revision()" (valueChange)="setChannel(channel.key, $event)">
                  <input type="number" class="form-control form-control-sm" id="{{field()}}_{{channel.key}}_{{key()}}_number" min="0" max="255" step="1"
                    [attr.aria-label]="channel.label" #channelInput [value]="channelNumber(channel.key)" (change)="setChannelNumber(channel.key, channelInput)">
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
  /** The JSON key it is saved with, also used in the element ids. */
  readonly field = input<'base_color' | 'background_base_color'>('base_color');
  readonly label = input('Base colour');
  /** The colour it starts with when it is switched on. */
  readonly start = input<JsonObject>(fromHex(DEFAULT_BASE_COLOR));
  /** A new one reloads the channels (the host cancelled). */
  readonly revision = input<unknown>(null);
  readonly valueChange = output<JsonObject | null>();

  readonly channels = [{ key: 'red', label: 'Red' }, { key: 'green', label: 'Green' }, { key: 'blue', label: 'Blue' }] as const;
  readonly moment = fieldMoment('base_color');
  readonly templated = computed(() => containsTemplateUse(this.value()));
  readonly calculated = computed(() => containsEngineExpression(this.value()));
  readonly hex = computed(() => toHex(this.value() ?? {}));

  setDefined(defined: boolean): void {
    this.valueChange.emit(defined ? this.start() : null);
  }

  channelNumber(channel: Channel): number {
    return num(this.value()?.[channel]) ?? 0;
  }

  /** A calculation, or null for going back to a number. */
  setChannel(channel: Channel, value: unknown): void {
    this.valueChange.emit({ ...this.value() ?? {}, [channel]: value ?? 0 });
  }

  setChannelNumber(channel: Channel, input: HTMLInputElement): void {
    const value = Number(input.value);
    const accepted = input.value.trim() !== '' && Number.isFinite(value) ? Math.round(Math.min(255, Math.max(0, value))) : this.channelNumber(channel);
    // written here too: the view does not refresh it when the channel already had that value
    input.value = String(accepted);
    if (accepted !== this.channelNumber(channel)) {
      this.setChannel(channel, accepted);
    }
  }

  pick(hex: string): void {
    this.valueChange.emit(fromHex(hex, this.value() ?? {}));
  }
}
