import { Directive, forwardRef, input } from '@angular/core'
import { NG_VALIDATORS, Validator, AbstractControl, Validators } from '@angular/forms';

@Directive({
  selector: '[appMaxValidator]', 
  providers: [{provide: NG_VALIDATORS, useExisting: MaxDirective, multi: true}]
})
export class MaxDirective implements Validator {

  readonly max = input<number | string>(undefined);

  constructor() { }

  validate(control: AbstractControl):{[key: string]: any} {
    return Validators.max(Number(this.max()))(control);
  }

}
