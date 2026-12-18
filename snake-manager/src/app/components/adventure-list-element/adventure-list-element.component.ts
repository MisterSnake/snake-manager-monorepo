import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { Adventure } from 'src/app/models/adventure';

import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink],
  selector: 'app-adventure-list-element',
  templateUrl: './adventure-list-element.component.html',
  styleUrls: ['./adventure-list-element.component.css']
})
export class AdventureListElementComponent {

  readonly adventure = input.required<Adventure>();
  readonly isDeleting = input.required<boolean>();
  readonly isCreating = input.required<boolean>();
  readonly isSelected = input.required<boolean>();
  // Inputs of their own: both change on the same Adventure object, which alone would not refresh this view.
  /** The server has it, so it can be played. */
  readonly saved = input.required<boolean>();
  readonly published = input.required<boolean>();
  readonly playAdventureEvent = output<Adventure>();
  readonly deleteAdventureEvent = output<Adventure>();
  readonly selectAdventureEvent = output<Adventure>();
  readonly cancelCreateAdventureEvent = output<Adventure>();
  readonly acceptCreateAdventureEvent = output<Adventure>();
  readonly editAdventureEvent = output<Adventure>();



  playAdventure(){
    this.playAdventureEvent.emit(this.adventure());
  }

  deleteAdventure(){
    this.deleteAdventureEvent.emit(this.adventure());
  }

  // Keyboard access for the row: Enter or Space selects it, unless the key was pressed on a button inside it.
  selectWithKey(event: Event){
    if(event.target !== event.currentTarget){
      return;
    }
    event.preventDefault();
    this.selectAdventure();
  }

  selectAdventure(){
    this.selectAdventureEvent.emit(this.adventure());
  }

  editAdventure(){
    this.editAdventureEvent.emit(this.adventure());
  }

  cancelCreateAdventure(){
    this.cancelCreateAdventureEvent.emit(this.adventure());
  }

  acceptName(){
    const adventure = this.adventure();
    adventure.isNew = false;
    this.acceptCreateAdventureEvent.emit(adventure);
  }



}
