import { Component, ChangeDetectionStrategy, computed, input, linkedSignal, output, inject } from '@angular/core';
import { eSelectButton } from 'src/app/enums/eSelectButton';
import { OptionButtonService } from 'src/app/services/option-button.service';
import { eSize } from 'src/app/enums/eSize';


@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [],
  selector: 'app-drop-down-button',
  templateUrl: './drop-down-button.component.html',
  styleUrls: ['./drop-down-button.component.css']
})
export class DropDownButtonComponent {
  private _buttonService = inject(OptionButtonService);


  readonly eventSelectButton = output<eSelectButton>();
  readonly key = input.required<string>();
  readonly optionList = input.required<eSelectButton[]>();
  /** null: nothing selected yet. */
  readonly initialOption = input.required<eSelectButton | null>();
  readonly useSmallButton = input<boolean>(true);
  readonly useLateralDropDown = input<boolean>(true); 
  readonly size = input<eSize | null>(null);

  readonly buttonWidthStyle = computed(() => {
    const size = this.size();
    return size !== null ? `dropdown-size-${size.toString()}` : '';
  });

  // Starts from `initialOption` and follows it when it changes; a user pick overrides it until then.
  readonly selectedButton = linkedSignal(() => this.initialOption());
  readonly selectedButtonStyle = computed(() => this.getButtonStyle(this.selectedButton()));
  readonly selectedButtontext = computed(() => this.getButtonName(this.selectedButton()));

  enumSelectButton = eSelectButton;

  getButtonName(option: eSelectButton | null): string{
    return this._buttonService.getButtonText(option);
  }

  getButtonStyle(option: eSelectButton | null) : string{
    return this._buttonService.getStyle(option);
  }

  selectOption(option:eSelectButton){
    this.selectedButton.set(option);
    this.eventSelectButton.emit(option);
  }
}
