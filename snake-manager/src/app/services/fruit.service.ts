import { Injectable } from '@angular/core';
import { Subject, BehaviorSubject  } from 'rxjs';
import { FruitData } from '../models/FruitData';

@Injectable({
  providedIn: 'root'
})
export class FruitService {

  public eventDeleteFruit: Subject<FruitData> = new Subject<FruitData>();
  public eventCreateFruit: Subject<FruitData> = new Subject<FruitData>();
  public eventSetFruitList: BehaviorSubject<FruitData[]> = new BehaviorSubject<FruitData[]>([]);
  public eventUpdateFruit: Subject<FruitData> = new Subject<FruitData>();
  
  public fruitList: FruitData[] = [];
  

  constructor() { }

  setFruitList(fruitList:FruitData[]){

  }
}
