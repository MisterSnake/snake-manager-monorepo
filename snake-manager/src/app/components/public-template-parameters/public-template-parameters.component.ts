import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { PublicTemplateParameter } from '../../models/publicTemplate';

/** The parameters a published template asks for, with their defaults. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-public-template-parameters',
  template: `
    @if (parameters().length === 0) {
      <p class="small text-body-secondary mb-0">It has no parameters.</p>
    } @else {
      <table class="table table-sm w-auto mb-0 parameters">
        <thead><tr><th scope="col">Parameter</th><th scope="col">Default</th></tr></thead>
        <tbody>
          @for (parameter of parameters(); track parameter.name) {
            <tr>
              <td>{{parameter.name}}</td>
              <td>{{defaultText(parameter)}}</td>
            </tr>
          }
        </tbody>
      </table>
    }`
})
export class PublicTemplateParametersComponent {
  readonly parameters = input.required<readonly PublicTemplateParameter[]>();

  defaultText(parameter: PublicTemplateParameter): string {
    if ('default_value' in parameter) {
      return JSON.stringify(parameter.default_value);
    }
    return parameter.optional ? 'none (optional)' : 'required';
  }
}
