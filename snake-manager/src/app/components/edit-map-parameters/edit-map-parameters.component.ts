import { Component, ChangeDetectionStrategy, input, inject, output } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms'
import { Subject } from 'rxjs';
import { MapParameters } from 'src/app/models/mapParameters';
import { SectionHostControls, SectionParametersComponent } from '../section-parameters/section-parameters.component';
import { SectionDevice } from 'src/app/engine/configuration-check';
import { SectionCommand, SectionFallback } from '../section-parameters/section-context';
import { SectionActionsComponent } from '../section-actions/section-actions.component';
import { injectSectionActions } from '../section-actions/section-actions';

/** One of a map's sections (general, desktop or mobile): the shared section editor in map scope, with its action bar. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, SectionActionsComponent, SectionParametersComponent],
  selector: 'app-edit-map-parameters',
  templateUrl: './edit-map-parameters.component.html',
  styleUrls: ['./edit-map-parameters.component.css']
})
export class EditMapParametersComponent {
  private _formBuilder = inject(NonNullableFormBuilder);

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

  /** False while maps are being created, deleted or reordered: no Test is offered. */
  readonly testable = input(true);
  readonly test = output<void>();

  /** The section editor adds its controls here. */
  readonly mapParameterForm = this._formBuilder.group<SectionHostControls>({});

  private readonly eventSave = new Subject<SectionCommand>();
  // Stable reference for the template: asObservable() would create a new one on every check.
  readonly eventSave$ = this.eventSave.asObservable();

  readonly actions = injectSectionActions({
    form: this.mapParameterForm,
    key: () => this.key(),
    label: () => this.title(),
    map: true,
    apply: command => this.eventSave.next(command)
  });

  saveChanges(){
    this.actions.save();
  }

  cancelChanges(){
    this.actions.cancel();
  }
}
