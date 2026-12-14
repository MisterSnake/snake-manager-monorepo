import { Component, OnInit, EventEmitter, Output, Input } from '@angular/core';
import { eSelectButton } from 'src/app/enums/eSelectButon';
import { OptionButtonService } from 'src/app/services/option-button.service';
import { eSize } from 'src/app/enums/eSize';
import { NgFor, NgClass } from '@angular/common';


@Component({
  imports: [NgFor, NgClass],
  selector: 'app-drop-down-button',
  templateUrl: './drop-down-button.component.html',
  styleUrls: ['./drop-down-button.component.css']
})
export class DropDownButtonComponent implements OnInit {

  @Output() eventSelectButton: EventEmitter<eSelectButton> = new EventEmitter();
  @Input() key: string;
  @Input() optionList: eSelectButton[];
  @Input() set initialOption(value: eSelectButton) {
    this.selectedButton = value;
    this.selectedButtonStyle = this.getButtonStyle(value);

  } 
  @Input() useSmallButton : boolean = true
  @Input() useLateralDropDown : boolean = true 
  @Input() size: eSize = null

  get buttonWidthStyle():string {
    if(this.size !== null){
      return `dropdown-size-${this.size.toString()}`
    }
    return ''
  }

  _selectedButton: eSelectButton;
  get selectedButton(): eSelectButton{
    return this._selectedButton;
  }
  
  set selectedButton(value: eSelectButton){
    this.selectedButtontext = this.getButtonName(value);
    this._selectedButton = value;
  }

  _selectedButtonStyle: string;
  set selectedButtonStyle(style: string){
    this._selectedButtonStyle = style;
  }

  get selectedButtonStyle(): string{
    return this._selectedButtonStyle;
  }

  enumSelectButton = eSelectButton;

  selectedButtontext:string;

  constructor(private _buttonService: OptionButtonService ) { }

  ngOnInit(): void {

  }

  getButtonName(option: eSelectButton): string{
    return this._buttonService.getButtonText(option);
  }

  getButtonStyle(option: eSelectButton) : string{
    return this._buttonService.getStyle(option);
  }

  selectOption(option:eSelectButton){
    this.selectedButton = option;
    this.selectedButtonStyle = this.getButtonStyle(option);
    this.eventSelectButton.emit(option);
  }
}
