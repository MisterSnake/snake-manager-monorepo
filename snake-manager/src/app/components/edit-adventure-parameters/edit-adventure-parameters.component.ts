import { Component, ChangeDetectionStrategy, input, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { AdventureGlobalParameters } from '../../models/adventureGlobalParameters'
import { EventBusService } from './../../services/event-bus.service';
import { eEmitEvent } from './../../enums/eEmitEvent';
import { EmitEvent } from './../../models/EmitEvent';
import { SectionHostControls, SectionParametersComponent } from '../section-parameters/section-parameters.component';
import { SectionDevice } from 'src/app/engine/configuration-check';
import { SectionFallback } from '../section-parameters/section-context';
import { AdventureContext } from 'src/app/variables/adventure-context';

/** One of the adventure's global sections (general, desktop or mobile): the shared section editor in global scope. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, SectionParametersComponent],
  selector: 'app-edit-adventure-parameters',
  templateUrl: './edit-adventure-parameters.component.html',
  styleUrls: ['./edit-adventure-parameters.component.css']
})
export class EditAdventureParametersComponent {
  private _formBuilder = inject(NonNullableFormBuilder);
  private _eventBus = inject(EventBusService);
  private readonly adventure = inject(AdventureContext, { optional: true });

  readonly globalParameters = input.required<AdventureGlobalParameters>();
  readonly isGeneral = input.required<boolean>();
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly key = input.required<string>();
  /** The sections the game reads after this one (see SectionParametersComponent). */
  readonly fallbacks = input<readonly SectionFallback[]>([]);
  /** Which of the level's sections it edits. */
  readonly device = input<SectionDevice>('general');

  /** True while the adventure holds template versions changed and not saved. */
  readonly hasReplacements = () => (this.adventure?.replaced().length ?? 0) > 0;

  /** The section editor adds its controls here. */
  readonly parametersForm = this._formBuilder.group<SectionHostControls>({});

  private readonly eventSave = new Subject<boolean>();
  // Stable reference for the template: asObservable() would create a new one on every check.
  readonly eventSave$ = this.eventSave.asObservable();

  saveChanges(){
    this.eventSave.next(true);
    this.parametersForm.reset(this.parametersForm.value);
    this._eventBus.emit( new EmitEvent(eEmitEvent.updateJson, null));
  }

  cancelChanges(){
    this.eventSave.next(false);
    this.parametersForm.reset(this.parametersForm.value);
    this._eventBus.emit(new EmitEvent(eEmitEvent.discardReplacements, null));
  }
}
