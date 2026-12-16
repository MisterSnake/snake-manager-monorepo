import { Injectable } from '@angular/core';
import { AbstractControl, ValidationErrors } from '@angular/forms';

const INTEGER_TEXT = /^[+-]?\d+$/;

@Injectable({
  providedIn: 'root'
})
export class ValidatorsService {

  /**
   * Fails with `{ notInteger: true }` unless the value is a whole number (a number, or a string of digits with an
   * optional sign and no spaces). An empty value passes: that is for Validators.required to decide.
   * Uses no `this`, because it is handed to forms unbound.
   */
  isInteger(control: AbstractControl): ValidationErrors | null {
    const value: unknown = control.value;
    if (value === null || value === undefined || value === '') {
      return null;
    }
    const valid = typeof value === 'number'
      ? Number.isInteger(value)
      : typeof value === 'string' && INTEGER_TEXT.test(value);
    return valid ? null : { notInteger: true };
  }
}
