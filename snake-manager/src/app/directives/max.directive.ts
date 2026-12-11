import { Directive, Input, forwardRef } from '@angular/core'
import { NG_VALIDATORS, Validator, AbstractControl, Validators } from '@angular/forms';

@Directive({
  standalone: false,
  selector: '[appMaxValidator]', 
  providers: [{provide: NG_VALIDATORS, useExisting: MaxDirective, multi: true}]
})
export class MaxDirective implements Validator {

  @Input() max: number | string;

  constructor() { }

  validate(control: AbstractControl):{[key: string]: any} {
    return Validators.max(Number(this.max))(control);
  }

}
