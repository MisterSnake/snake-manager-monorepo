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

  readonly adventure = input<Adventure>(undefined);
  readonly isDeleting = input<boolean>(undefined);
  readonly isCreating = input<boolean>(undefined);
  readonly isSelected = input<boolean>(undefined);
  readonly deleteAdventureEvent = output<Adventure>();
  readonly selectAdventureEvent = output<Adventure>();
  readonly cancelCreateAdventureEvent = output<Adventure>();
  readonly acceptCreateAdventureEvent = output<Adventure>();
  readonly editAdventureEvent = output<Adventure>();

  constructor() { 
    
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
