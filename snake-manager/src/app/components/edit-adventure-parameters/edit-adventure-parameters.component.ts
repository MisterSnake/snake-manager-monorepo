import { Component, ChangeDetectionStrategy, WritableSignal, input, signal, inject } from '@angular/core';
import { AdventureGlobalParameters } from '../../models/adventureGlobalParameters'
import { Dimensions } from './../../models/dimensions';
import { NumericValidationParameters} from './../../models/numericValidationParameters'
import { EventBusService } from './../../services/event-bus.service';
import { eEmitEvent } from './../../enums/eEmitEvent';
import { EmitEvent } from './../../models/EmitEvent';

import { FormsModule } from '@angular/forms';
import { NumberValidationMessagesComponent } from '../number-validation-messages/number-validation-messages.component';
import { MaxDirective } from '../../directives/max.directive';
import { MinDirective } from '../../directives/min.directive';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, NumberValidationMessagesComponent, MaxDirective, MinDirective],
  selector: 'app-edit-adventure-parameters',
  templateUrl: './edit-adventure-parameters.component.html',
  styleUrls: ['./edit-adventure-parameters.component.css']
})
export class EditAdventureParametersComponent {
  private _eventBus = inject(EventBusService);


  readonly globalParameters = input.required<AdventureGlobalParameters>();
  readonly isGeneral = input.required<boolean>();
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly key = input.required<string>();

  winAtValidations = new NumericValidationParameters('WinAt','winAtInput',1,1,100);
  difficultyValidations = new NumericValidationParameters('Difficulty','difficultyInput',1,1,3);
  speedValidations = new NumericValidationParameters('Speed','speedInput',1,1,30);
  dimensionYValidations = new NumericValidationParameters('Dimension Y','inputDimensionY',1,15,100);
  dimensionXValidations = new NumericValidationParameters('Dimension X','inputDimensionX',1,15,100);

  readonly defineWinAt = signal(false);
  readonly defineDifficulty = signal(false);
  readonly defineSpeed = signal(false);
  readonly defineDimensions = signal(false);
  readonly difficulty = signal(1);
  readonly speed = signal(20);
  readonly dimensionX = signal(20);
  readonly dimensionY = signal(20);
  readonly winAt = signal(20);
  readonly parametersEdited = signal(false);

  // Every edit made from the form goes through here so the Save/Cancel buttons know there is something to save.
  edit<T>(field: WritableSignal<T>, value: T){
    field.set(value);
    this.parametersEdited.set(true);
  }

  saveChanges(){
    this.parametersEdited.set(false);
    const globalParameters = this.globalParameters();
    globalParameters.winAt = this.defineWinAt() ? this.winAt(): null;
    globalParameters.difficulty = this.defineDifficulty() ? this.difficulty(): null;
    globalParameters.speed = this.defineSpeed() ? this.speed(): null;
    globalParameters.dimensions = this.defineDimensions() ? new Dimensions(this.dimensionX(),this.dimensionY()) : null;
    this._eventBus.emit( new EmitEvent(eEmitEvent.updateJson, null));
  }

  cancelChanges(){
    this.parametersEdited.set(false);
    const globalParameters = this.globalParameters();
    if(globalParameters.winAt == null){
      this.defineWinAt.set(false);
    }else{
      this.defineWinAt.set(true);
      this.winAt.set(globalParameters.winAt);
    }
    if(globalParameters.difficulty == null){
      this.defineDifficulty.set(false);
    }else{
      this.defineDifficulty.set(true);
      this.difficulty.set(globalParameters.difficulty);
    }
    if(globalParameters.speed == null){
      this.defineSpeed.set(false);
    }else{
      this.defineSpeed.set(true);
      this.speed.set(globalParameters.speed);
    }
    if(globalParameters.dimensions == null){
      this.defineDimensions.set(false);
    }else{
      this.defineDimensions.set(true);
      // a loaded Dimensions defaults a missing size to 0
      this.dimensionX.set(globalParameters.dimensions.x ?? 0);
      this.dimensionY.set(globalParameters.dimensions.y ?? 0);
    }
  }

  displayErrorObject(object: any): string {
    return Object.keys(object).reduce((acum,current) => acum+' , '+current);
  }

}
