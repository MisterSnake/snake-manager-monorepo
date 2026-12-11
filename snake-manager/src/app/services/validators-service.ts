import { Injectable } from '@angular/core';
import { UntypedFormControl } from '@angular/forms';

@Injectable({
  providedIn: 'root'
})
export class ValidatorsService {

  constructor() { }


  isInteger(control:UntypedFormControl) {

    // here, notice we use the ternary operator to return null when value is the integer we want.
    // you are supposed to return null for the validation to pass.

    return control.value === '' || control.value === null || ((parseFloat(control.value) == parseInt(control.value)) && !isNaN(control.value)) ? null : {
       notInteger: true
    }
  }
}
