import { Directive, forwardRef, input } from '@angular/core'
import { NG_VALIDATORS, Validator, AbstractControl, Validators } from '@angular/forms'



@Directive({
  selector: '[appMinValidator]',
  providers: [{ provide: NG_VALIDATORS, useExisting: MinDirective, multi: true }]
})

export class MinDirective implements Validator {

  readonly min = input<number | string>(undefined);

  validate(control: AbstractControl): { [key: string]: any } {

    return Validators.min(Number(this.min()))(control);



  }

}