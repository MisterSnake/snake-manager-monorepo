import { Directive, input } from '@angular/core'
import { NG_VALIDATORS, Validator, AbstractControl, ValidationErrors, Validators } from '@angular/forms';



@Directive({
  selector: '[appMinValidator]',
  providers: [{ provide: NG_VALIDATORS, useExisting: MinDirective, multi: true }]
})

export class MinDirective implements Validator {

  /** Unset (null): no limit. */
  readonly min = input<number | string | null>(null);

  validate(control: AbstractControl): ValidationErrors | null {
    const limit = this.min();
    return limit === null ? null : Validators.min(Number(limit))(control);
  }

}