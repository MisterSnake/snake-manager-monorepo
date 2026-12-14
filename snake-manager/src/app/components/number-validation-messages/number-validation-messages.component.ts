import { Component, ChangeDetectionStrategy, computed, effect, input, signal } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms'
import { NumericValidationParameters} from './../../models/numericValidationParameters'
import { NgIf, NgFor } from '@angular/common';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIf, NgFor],
  selector: 'app-number-validation-messages',
  templateUrl: './number-validation-messages.component.html',
  styleUrls: ['./number-validation-messages.component.css']
})
export class NumberValidationMessagesComponent {

  readonly inputForm = input<UntypedFormGroup>();
  readonly inputs = input<NumericValidationParameters | NumericValidationParameters[]>();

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
    return inputs
      .map(input => ({ input, errors: input.controlSelector(form)?.errors }))
      .filter(message => message.errors);
  });

  getKeys(object){
   return  Object.keys(object)
  }

}
