import { Component, ChangeDetectionStrategy, input, linkedSignal, output, inject } from '@angular/core';
import { Adventure} from '../../models/adventure'
import { AdventureService } from 'src/app/services/adventure.service';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';


@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, FormsModule],
  selector: 'app-adventure-preview',
  templateUrl: './adventure-preview.component.html',
  styleUrls: ['./adventure-preview.component.css']
})
export class AdventurePreviewComponent {
  private _adventureService = inject(AdventureService);
  private _toastr = inject(ToastrService);


  readonly adventure = input.required<Adventure>();
  readonly editAdventureEvent = output<Adventure>();
  /** The adventure was changed in place after the server accepted it. */
  readonly savedAdventureEvent = output<Adventure>();

  // The form fields restart from the adventure whenever a different one is selected.
  readonly adventureName = linkedSignal(() => this.adventure().name);
  readonly adventureDescription = linkedSignal(() => this.adventure().description);
  readonly publish = linkedSignal(() => this.adventure().ready);
  readonly changesMade = linkedSignal(() => { this.adventure(); return false; });

  setName(value: string){
    this.adventureName.set(value);
    this.changesMade.set(true);
  }

  setDescription(value: string){
    this.adventureDescription.set(value);
    this.changesMade.set(true);
  }

  setPublish(value: boolean){
    this.publish.set(value);
    this.changesMade.set(true);
  }

  changeDescription(){
    // Apply to the adventure only once the server accepted it, so a failed save doesn't leave the UI showing unsaved values as saved
    const adventure = this.adventure();
    const name = this.adventureName();
    const description = this.adventureDescription();
    const ready = this.publish();
    if(adventure.dbId === null){
      return;
    }
    this._adventureService.updateAdventure(adventure.dbId, name, description, null, ready).subscribe({
      next: () => {
        adventure.name = name;
        adventure.description = description;
        adventure.ready = ready;
        this.changesMade.set(false);
        this.savedAdventureEvent.emit(adventure);
      },
      error: () => this._toastr.error('Your changes could not be saved. Please try again.', 'Save failed')
    });
  }

  cancelDescription(){
    const adventure = this.adventure();
    this.adventureName.set(adventure.name);
    this.adventureDescription.set(adventure.description);
    this.publish.set(adventure.ready);
    this.changesMade.set(false);
  }

}
