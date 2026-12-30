import { Component, ChangeDetectionStrategy, input, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { AdventureGlobalParameters } from '../../models/adventureGlobalParameters'
import { SectionHostControls, SectionParametersComponent } from '../section-parameters/section-parameters.component';
import { SectionDevice } from 'src/app/engine/configuration-check';
import { SectionCommand, SectionFallback } from '../section-parameters/section-context';
import { SectionActionsComponent } from '../section-actions/section-actions.component';
import { injectSectionActions } from '../section-actions/section-actions';

/** One of the adventure's global sections (general, desktop or mobile): the shared section editor in global scope. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, SectionActionsComponent, SectionParametersComponent],
  selector: 'app-edit-adventure-parameters',
  templateUrl: './edit-adventure-parameters.component.html',
  styleUrls: ['./edit-adventure-parameters.component.css']
})
export class EditAdventureParametersComponent {
  private _formBuilder = inject(NonNullableFormBuilder);

  readonly globalParameters = input.required<AdventureGlobalParameters>();
  readonly isGeneral = input.required<boolean>();
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly key = input.required<string>();
  /** The sections the game reads after this one (see SectionParametersComponent). */
  readonly fallbacks = input<readonly SectionFallback[]>([]);
  /** Which of the level's sections it edits. */
  readonly device = input<SectionDevice>('general');

  /** The section editor adds its controls here. */
  readonly parametersForm = this._formBuilder.group<SectionHostControls>({});

  private readonly eventSave = new Subject<SectionCommand>();
  // Stable reference for the template: asObservable() would create a new one on every check.
  readonly eventSave$ = this.eventSave.asObservable();

  readonly actions = injectSectionActions({
    form: this.parametersForm,
    key: () => this.key(),
    label: () => `Global parameters: ${this.title()}`,
    map: false,
    apply: command => this.eventSave.next(command)
  });

  saveChanges(){
    this.actions.save();
  }

  cancelChanges(){
    this.actions.cancel();
  }
}
