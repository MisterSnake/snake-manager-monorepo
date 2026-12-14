import { Component, ChangeDetectionStrategy, effect, input, signal } from '@angular/core';
import {GlobalAdventure} from './../../models/globalAdventure'
import { Observable } from 'rxjs';
import { JsonPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatrixPrinter } from '../../pipes/matrix-printer.pipe';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JsonPipe, FormsModule, MatrixPrinter],
  selector: 'app-json-viewer',
  templateUrl: './json-viewer.component.html',
  styleUrls: ['./json-viewer.component.css']
})
export class JsonViewerComponent {
 
   readonly configuration = input<GlobalAdventure>(undefined);
   readonly events = input<Observable<object>>(undefined);

   readonly jsonText = signal<object>({});

  constructor() {
    // Follows the events stream of the current input and unsubscribes when it changes or the component is destroyed.
    effect(onCleanup => {
      const subscription = this.events().subscribe(x => this.jsonText.set(x));
      onCleanup(() => subscription.unsubscribe());
    });
  }

}
