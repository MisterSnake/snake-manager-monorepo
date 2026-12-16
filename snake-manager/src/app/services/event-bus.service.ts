import { Injectable } from '@angular/core';
import { Subject, Subscription } from 'rxjs';
import { eEmitEvent} from './../enums/eEmitEvent'
import { EmitEvent, EmitEventPayloads } from '../models/EmitEvent';
import { filter, map } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class EventBusService {

  private subjects = new Subject<EmitEvent>();

  emit<E extends eEmitEvent>(event: EmitEvent<E>){
    this.subjects.next(event);
  } 

  on<E extends eEmitEvent>(event: E, action: (value: EmitEventPayloads[E]) => void): Subscription {
    return this.subjects
           .pipe(
               filter((e: EmitEvent) => e.name === event),
               // EmitEvent ties the value's type to its name, and the name was just checked
               map((e: EmitEvent) => e.value as EmitEventPayloads[E])
             )
               .subscribe(action);
  }
}
