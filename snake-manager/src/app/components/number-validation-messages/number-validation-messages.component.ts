import { Component, OnInit, Input } from '@angular/core';
import {NgForm, UntypedFormGroup} from '@angular/forms'
import { NumericValidationParameters} from './../../models/numericValidationParameters'
import { NgIf, NgFor } from '@angular/common';

@Component({
  imports: [NgIf, NgFor],
  selector: 'app-number-validation-messages',
  templateUrl: './number-validation-messages.component.html',
  styleUrls: ['./number-validation-messages.component.css']
})
export class NumberValidationMessagesComponent implements OnInit {

  _inputForm: UntypedFormGroup;
  @Input() set inputForm(value: UntypedFormGroup ){
    this._inputForm = value;
  }

  get inputForm(): UntypedFormGroup{
    return this._inputForm;
  }

  
  _inputs: NumericValidationParameters[]
  @Input() set inputs(value: NumericValidationParameters | NumericValidationParameters[]) {
    if (Array.isArray(value)){
      this._inputs = value;
    }else{
      var inputs = [];
      inputs.push(value);
      this._inputs = inputs;
    } 
  }

  getKeys(object){
   return  Object.keys(object)
  }

  constructor() { }

  ngOnInit(): void {

  }

}
