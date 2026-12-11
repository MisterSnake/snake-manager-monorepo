import { Directive, Input, forwardRef } from '@angular/core'
import { NG_VALIDATORS, Validator, AbstractControl, Validators } from '@angular/forms'



@Directive({
  standalone: false,
  selector: '[appMinValidator]',
  providers: [{ provide: NG_VALIDATORS, useExisting: MinDirective, multi: true }]
})

export class MinDirective implements Validator {

  @Input() min: number | string;

  validate(control: AbstractControl): { [key: string]: any } {

    return Validators.min(Number(this.min))(control);



  }

}