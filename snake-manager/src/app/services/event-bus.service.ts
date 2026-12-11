import { Injectable } from '@angular/core';
import { Subject, Subscription } from 'rxjs';
import { eEmitEvent} from './../enums/eEmitEvent'
import { EmitEvent } from '../models/EmitEvent';
import { filter, map } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class EventBusService {

  private subjects = new Subject();
  constructor() { }

  emit(event: EmitEvent){
    this.subjects.next(event);
  } 

  on(event: eEmitEvent, action: any): Subscription {
    return this.subjects
           .pipe(
               filter((e: EmitEvent) => {
                 return e.name === event;
               }),
               map((e: EmitEvent) => {
                 return e.value;
               })
             )
               .subscribe(action);
  }
}