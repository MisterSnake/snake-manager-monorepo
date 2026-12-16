import { Component, ChangeDetectionStrategy, computed, effect, input, signal } from '@angular/core';
import { AbstractControl } from '@angular/forms'
import { NumericValidationParameters} from './../../models/numericValidationParameters'


@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [],
  selector: 'app-number-validation-messages',
  templateUrl: './number-validation-messages.component.html',
  styleUrls: ['./number-validation-messages.component.css']
})
export class NumberValidationMessagesComponent {

  readonly inputForm = input.required<AbstractControl>();
  readonly inputs = input.required<NumericValidationParameters | NumericValidationParameters[]>();

  // Bumped whenever the form's value, status, touched or dirty state changes, or its controls are replaced.
  private readonly formChanges = signal(0);

  constructor() {
    effect(onCleanup => {
      const subscription = this.inputForm().events.subscribe(() => this.formChanges.update(n => n + 1));
      onCleanup(() => subscription.unsubscribe());
    });
  }

  // The messages to show now: one entry per input whose control has errors.
  readonly messages = computed(() => {
    this.formChanges();
    const form = this.inputForm();
    const value = this.inputs();
    const inputs = Array.isArray(value) ? value : [value];
    if(!(form.invalid && (form.dirty || form.touched))){
      return [];
    }
    return inputs.flatMap(input => {
      const errors = input.controlSelector(form).errors;
      return errors ? [{ input, errors }] : [];
    });
  });

  getKeys(object: object){
   return  Object.keys(object)
  }

}
