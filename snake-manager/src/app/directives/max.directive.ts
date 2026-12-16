import { Directive, input } from '@angular/core'
import { NG_VALIDATORS, Validator, AbstractControl, ValidationErrors, Validators } from '@angular/forms';

@Directive({
  selector: '[appMaxValidator]', 
  providers: [{provide: NG_VALIDATORS, useExisting: MaxDirective, multi: true}]
})
export class MaxDirective implements Validator {

  /** Unset (null): no limit. */
  readonly max = input<number | string | null>(null);

  validate(control: AbstractControl): ValidationErrors | null {
    const limit = this.max();
    return limit === null ? null : Validators.max(Number(limit))(control);
  }

}
