import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { Adventure } from 'src/app/models/adventure';

import { FormsModule } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MapThumbnailComponent } from '../map-thumbnail/map-thumbnail.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, MapThumbnailComponent, NgTemplateOutlet, RouterLink],
  selector: 'app-adventure-list-element',
  host: { '[class.open]': 'open()' },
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
  /** Its place in the list: picks the row's colour and picture. */
  readonly pattern = input(0);
  /** Its details are shown right below it. */
  readonly open = input(false);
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

  // The row's buttons do their own thing: they neither open nor close it.
  selectWithClick(event: Event){
    if(!(event.target as Element).closest('.actions')){
      this.selectAdventure();
    }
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
