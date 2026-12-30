import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import { ColorFormula, PLACE_SOURCES } from 'src/app/models/colorFormula';
import { fieldMoment } from 'src/app/models/engineVariables';
import { JsonObject, asRecord, containsEngineExpression, isRecord, num } from 'src/app/utils';
import { ColorValueComponent } from '../color-value/color-value.component';
import { injectGraphicVariables } from '../graphic-view/graphic-variables';
import { NumericValueComponent } from '../numeric-value/numeric-value.component';
import { fromHex } from './hex';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';

type Channel = 'red' | 'green' | 'blue';
/** A colour of a section: its channels or a formula, or the variable of the map's colour (only the background). */
export type SectionColor = JsonObject | string;
/** The colour a newly switched-on setting starts with. */
export const DEFAULT_BASE_COLOR = '#969696';

/**
 * A colour of a section (`base_color` or `background_base_color`): a switch, where the colour starts and its steps. The three channels of a fixed start are
 * each a number or a calculation; they are folded while they are all numbers, and the picker is left out while one is a calculation. A colour the editor
 * cannot edit, such as one with a template use, is shown read-only.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ColorValueComponent, NumericValueComponent, TemplatedBadgeComponent],
  selector: 'app-base-color',
  template: `
    <div class="mb-3 row graphics-field base-color">
      @let color = value();
      @if (color !== null && formula() === null) {
        <div class="col-sm-3">{{label()}}</div>
        <div class="col-sm-8"><app-templated-badge [value]="color" clearable="always" (cleared)="valueChange.emit(null)"></app-templated-badge></div>
      } @else {
        <div class="col-sm-3">
          <div class="form-check form-switch">
            <input type="checkbox" class="form-check-input" #defineInput id="define_{{field()}}_{{key()}}" [checked]="color !== null"
              (change)="setDefined(defineInput.checked)">
            <label class="form-check-label" for="define_{{field()}}_{{key()}}">{{label()}}</label>
          </div>
        </div>
        @if (color === null) {
          <div class="col-sm-4"><span class="d-inline-block">Not defined: the game decides</span></div>
        } @else {
          <app-color-value [value]="color" [calculated]="true" [compact]="true" [sources]="sources()" [moment]="moment()" [variables]="variables()?.values ?? null"
            [key]="field() + '_' + key()" [label]="label()" [revision]="revision()" (valueChange)="change($event)">
            @if (channelsStart(); as start) {
              @if (!calculated()) {
                <button type="button" class="btn btn-sm btn-link p-0 channels-toggle" [attr.aria-expanded]="channelsOpen()" [attr.aria-controls]="field() + '_channels_' + key()"
                  (click)="channelsOpen.set(!channelsOpen())">{{channelsOpen() ? 'Hide red, green and blue' : 'Use calculations'}}</button>
              }
              <div class="w-100 base-color-channels" id="{{field()}}_channels_{{key()}}" [hidden]="!channelsOpen()">
                @for (channel of channels; track channel.key) {
                  <div class="mb-2 d-flex align-items-start gap-2">
                    <label class="col-form-label-sm" style="min-width: 3.5rem" for="{{field()}}_{{channel.key}}_{{key()}}_number">{{channel.label}}</label>
                    <app-numeric-value [value]="start[channel.key] ?? 0" [moment]="moment()" [key]="field() + '_' + channel.key + '_' + key()"
                      [label]="channel.label" [revision]="revision()" (valueChange)="setChannel(channel.key, $event)">
                      <input type="number" class="form-control form-control-sm" id="{{field()}}_{{channel.key}}_{{key()}}_number" min="0" max="255" step="1"
                        [attr.aria-label]="channel.label" #channelInput [value]="channelNumber(channel.key)" (change)="setChannelNumber(channel.key, channelInput)">
                    </app-numeric-value>
                  </div>
                }
              </div>
            }
          </app-color-value>
        }
      }
    </div>`
})
export class BaseColorComponent {
  readonly value = input.required<SectionColor | null>();
  readonly key = input.required<string>();
  /** The JSON key it is saved with, also used in the element ids. */
  readonly field = input<'base_color' | 'background_base_color'>('base_color');
  readonly label = input("Map's colour");
  /** The colour it starts with when it is switched on. */
  readonly start = input<JsonObject>(fromHex(DEFAULT_BASE_COLOR));
  /** A new one reloads the calculations (the host cancelled). */
  readonly revision = input<unknown>(null);
  readonly valueChange = output<SectionColor | null>();

  readonly channels = [{ key: 'red', label: 'Red' }, { key: 'green', label: 'Green' }, { key: 'blue', label: 'Blue' }] as const;
  readonly variables = injectGraphicVariables();
  readonly moment = computed(() => fieldMoment(this.field()));
  readonly sources = computed(() => PLACE_SOURCES[this.field()]);
  readonly formula = computed(() => this.value() === null ? null : ColorFormula.load(this.value(), true));
  /** The channels it starts from; null when it starts from a colour of the map. */
  readonly channelsStart = computed(() => { const start = this.formula()?.start; return isRecord(start) ? start : null; });
  /** Whether a channel is a calculation. */
  readonly calculated = computed(() => containsEngineExpression(this.channelsStart()));
  /** Opened by a calculation, and left open when it goes back to a number: the author is there. */
  readonly channelsOpen = linkedSignal<boolean, boolean>({ source: this.calculated, computation: (calculated, previous) => calculated || (previous?.value ?? false) });

  setDefined(defined: boolean): void {
    this.valueChange.emit(defined ? this.start() : null);
  }

  change(value: unknown): void {
    if (value === null || typeof value === 'string' || isRecord(value)) {
      this.valueChange.emit(value);
    }
  }

  channelNumber(channel: Channel): number {
    return num(this.channelsStart()?.[channel]) ?? 0;
  }

  /** A calculation, or null for going back to a number. */
  setChannel(channel: Channel, value: unknown): void {
    this.change(new ColorFormula({ ...asRecord(this.channelsStart()), [channel]: value ?? 0 }, this.formula()?.steps).getSnakeParams());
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
}
