import { Component, ChangeDetectionStrategy, input, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms'
import { Subject } from 'rxjs';
import { MapParameters } from 'src/app/models/mapParameters';
import { EventBusService } from 'src/app/services/event-bus.service';
import { EmitEvent } from 'src/app/models/EmitEvent';
import { eEmitEvent } from 'src/app/enums/eEmitEvent';
import { SectionHostControls, SectionParametersComponent } from '../section-parameters/section-parameters.component';
import { SectionDevice } from 'src/app/engine/configuration-check';
import { SectionFallback } from '../section-parameters/section-context';
import { AdventureContext } from 'src/app/variables/adventure-context';

/** One of a map's sections (general, desktop or mobile): the shared section editor in map scope, with Save/Cancel. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, SectionParametersComponent],
  selector: 'app-edit-map-parameters',
  templateUrl: './edit-map-parameters.component.html',
  styleUrls: ['./edit-map-parameters.component.css']
})
export class EditMapParametersComponent {
  private _formBuilder = inject(NonNullableFormBuilder);
  private _eventBus = inject(EventBusService);
  private readonly adventure = inject(AdventureContext, { optional: true });

  readonly mapParameters = input.required<MapParameters>();
  readonly selectedMapName = input<string | undefined>(undefined);
  readonly isGeneral = input.required<boolean>();
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly key = input.required<string>();
  /** The sections the game reads after this one (see SectionParametersComponent). */
  readonly fallbacks = input<readonly SectionFallback[]>([]);
  /** Which of the level's sections it edits. */
  readonly device = input<SectionDevice>('general');
  /** The map's index in `custom_maps`, for the names of its map variables. */
  readonly mapIndex = input<number | null>(null);

  /** True while the adventure holds template versions changed and not saved. */
  readonly hasReplacements = () => (this.adventure?.replaced().length ?? 0) > 0;

  /** The section editor adds its controls here. */
  readonly mapParameterForm = this._formBuilder.group<SectionHostControls>({});

  private readonly eventSave = new Subject<boolean>();
  // Stable reference for the template: asObservable() would create a new one on every check.
  readonly eventSave$ = this.eventSave.asObservable();

  cancelChanges(){
    this.eventSave.next(false);
    this.mapParameterForm.reset(this.mapParameterForm.value);
    this._eventBus.emit(new EmitEvent(eEmitEvent.discardReplacements, null));
  }

  saveChanges(){
    this.eventSave.next(true);
    this.mapParameterForm.reset(this.mapParameterForm.value);
    this._eventBus.emit( new EmitEvent(eEmitEvent.updateJson, null));
  }
}
