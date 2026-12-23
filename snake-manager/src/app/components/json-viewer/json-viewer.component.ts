import { Component, ChangeDetectionStrategy, computed, effect, input, signal } from '@angular/core';
import {GlobalAdventure} from './../../models/globalAdventure'
import { Observable } from 'rxjs';
import { JsonPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { withoutGraphicContent } from '../../models/graphicTemplate';
import { MatrixPrinter } from '../../pipes/matrix-printer.pipe';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JsonPipe, FormsModule, MatrixPrinter],
  selector: 'app-json-viewer',
  templateUrl: './json-viewer.component.html',
  styleUrls: ['./json-viewer.component.css']
})
export class JsonViewerComponent {
 
   readonly configuration = input.required<GlobalAdventure>();
   readonly events = input.required<Observable<object>>();

   readonly jsonText = signal<object>({});
   /** What is shown: the content of graphic templates is left out. */
   readonly shown = computed(() => withoutGraphicContent(this.jsonText()));

  constructor() {
    // Follows the events stream of the current input and unsubscribes when it changes or the component is destroyed.
    effect(onCleanup => {
      const subscription = this.events().subscribe(x => this.jsonText.set(x));
      onCleanup(() => subscription.unsubscribe());
    });
  }

}
