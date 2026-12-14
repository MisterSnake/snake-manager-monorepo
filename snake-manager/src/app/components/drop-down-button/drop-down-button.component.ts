import { Component, ChangeDetectionStrategy, computed, input, linkedSignal, output } from '@angular/core';
import { eSelectButton } from 'src/app/enums/eSelectButon';
import { OptionButtonService } from 'src/app/services/option-button.service';
import { eSize } from 'src/app/enums/eSize';
import { NgFor, NgClass } from '@angular/common';


@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgFor, NgClass],
  selector: 'app-drop-down-button',
  templateUrl: './drop-down-button.component.html',
  styleUrls: ['./drop-down-button.component.css']
})
export class DropDownButtonComponent {

  readonly eventSelectButton = output<eSelectButton>();
  readonly key = input<string>(undefined);
  readonly optionList = input<eSelectButton[]>(undefined);
  readonly initialOption = input<eSelectButton>(undefined);
  readonly useSmallButton = input<boolean>(true);
  readonly useLateralDropDown = input<boolean>(true); 
  readonly size = input<eSize>(null);

  readonly buttonWidthStyle = computed(() => {
    const size = this.size();
    return size !== null ? `dropdown-size-${size.toString()}` : '';
  });

  // Starts from `initialOption` and follows it when it changes; a user pick overrides it until then.
  readonly selectedButton = linkedSignal(() => this.initialOption());
  readonly selectedButtonStyle = computed(() => this.getButtonStyle(this.selectedButton()));
  readonly selectedButtontext = computed(() => this.getButtonName(this.selectedButton()));

  enumSelectButton = eSelectButton;

  constructor(private _buttonService: OptionButtonService ) { }

  getButtonName(option: eSelectButton): string{
    return this._buttonService.getButtonText(option);
  }

  getButtonStyle(option: eSelectButton) : string{
    return this._buttonService.getStyle(option);
  }

  selectOption(option:eSelectButton){
    this.selectedButton.set(option);
    this.eventSelectButton.emit(option);
  }
}
