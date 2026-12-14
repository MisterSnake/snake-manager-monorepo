import { Component, OnInit, Input, OnDestroy } from '@angular/core';
import { eSelectButton } from 'src/app/enums/eSelectButon';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { EnemyDefinitions } from 'src/app/models/enemyDefinitions';
import { MapParameters } from 'src/app/models/mapParameters';
import { Quantity } from 'src/app/models/quantity';
import { Observable, Subscription, Subject } from 'rxjs';
import { WallsComponent } from '../walls/walls.component';
import { EventBusService } from 'src/app/services/event-bus.service';
import { SubSink } from 'subsink';
import { eEmitEvent } from 'src/app/enums/eEmitEvent';
import { NgIf } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RangeDetailsComponent } from '../range-details/range-details.component';

@Component({
  imports: [NgIf, FormsModule, ReactiveFormsModule, RangeDetailsComponent],
  selector: 'app-enemy-quantities',
  templateUrl: './enemy-quantities.component.html',
  styleUrls: ['./enemy-quantities.component.css']
})
export class EnemyQuantitiesComponent implements OnInit, OnDestroy { 


   @Input() key: string;
   @Input() enemyQuantitiesInput: UntypedFormGroup;
   @Input() mapParameters: MapParameters;
   _enemyQuantities: EnemyDefinitions = null;
   @Input() set enemyQuantities(value: EnemyDefinitions){
    this._enemyQuantities = value;
    this.chargeControl();
   }

   syncQuantities: boolean = false;
   erraticEnemySusink = new SubSink();
   normalEnemySusink = new SubSink();

   get enemyQuantities(): EnemyDefinitions{
     return this._enemyQuantities;
   }

   @Input() events: Observable<boolean>; 
   @Input() eventSyncObservable : Observable<boolean>;


   private _eventSaveSubscription : Subscription;
   private _eventSyncSubscription : Subscription; 

   eventSave : Subject<boolean> = new Subject<boolean>();

   private _defineEnemyQuantities: boolean;
   get defineEnemyQuantities(): boolean{
     return this._defineEnemyQuantities;
   }

   set defineEnemyQuantities(value:boolean){
    this.enemyQuantitiesInput.markAsTouched();
    this._defineEnemyQuantities = value;
   }

   private _enemyNormalRange : Quantity = null;
   get enemyNormalRange(): Quantity{
     if(this._enemyNormalRange === null){
      this._enemyNormalRange = new Quantity();
     }
     return this._enemyNormalRange;
   }
   set enemyNormalRange(value: Quantity){
     this._enemyNormalRange = value;
   }

   private _enemyErraticRange : Quantity = null;
   get enemyErraticRange(): Quantity{
    if(this._enemyErraticRange === null){
      this._enemyErraticRange = new Quantity();
     }
     return this._enemyErraticRange;
   }
   set enemyErraticRange(value: Quantity){
    this._enemyErraticRange = value;
  }

  private _enemyNormalRangeFormGroup : UntypedFormGroup = null;
   get enemyNormalRangeGroup(): UntypedFormGroup{
     if(this._enemyNormalRangeFormGroup === null){
      this._enemyNormalRangeFormGroup = this._formBulder.group({});
      this.enemyQuantitiesInput.addControl('normalGroup',this._enemyNormalRangeFormGroup);
     }
     return this._enemyNormalRangeFormGroup;
   }

   private _enemyErraticRangeFormGroup : UntypedFormGroup = null;
   get enemyErraticRangeGroup(): UntypedFormGroup{
     if(this._enemyErraticRangeFormGroup === null){
      this._enemyErraticRangeFormGroup = this._formBulder.group({});
      this.enemyQuantitiesInput.addControl('erraticGroup',this._enemyErraticRangeFormGroup);
     }
     return this._enemyErraticRangeFormGroup;
   }

   normalEnemyListQuantity  = 0;
   erraticEnemyListQuantity = 0;

   buttonOpionListWithSync = [eSelectButton.Fixed, eSelectButton.Range, eSelectButton.Free, eSelectButton.None, eSelectButton.BoardSync]
   buttonOpionListWithoutSync = [eSelectButton.Fixed, eSelectButton.Range, eSelectButton.Free, eSelectButton.None]
   buttonOptionList = this.buttonOpionListWithoutSync

   get defaultSelection() { 
     return this.syncQuantities ? eSelectButton.BoardSync: eSelectButton.Free;
   }

  constructor(private _formBulder: UntypedFormBuilder, private _EventBus: EventBusService) {
    this.normalEnemySusink.sink = this._EventBus.on(eEmitEvent.changeBoardDefinedNormalEnemies, (x)=> {this.normalEnemyListQuantity = x; console.log(`normal:${x}`)});
    this.erraticEnemySusink.sink= this._EventBus.on(eEmitEvent.changeBoardDefinedRandomEnemies, (x)=> {this.erraticEnemyListQuantity = x; console.log(`erratic:${x}`)});
   }


  ngOnInit(): void {
    this._eventSaveSubscription =  this.events.subscribe((value) => this.saveForm(value));
    this._eventSyncSubscription = this.eventSyncObservable.subscribe((value) => this.setSync(value));
  }

  ngOnDestroy(): void {
    this._eventSaveSubscription.unsubscribe();
    this._eventSyncSubscription.unsubscribe();
  }

  saveForm(value: boolean){
    
    this.eventSave.next(value);
    if(value){
      this.enemyQuantities.normalEnemy = this.enemyNormalRange;
      this.enemyQuantities.erraticEnemy = this.enemyErraticRange;
      this.enemyQuantities.defineEnemyQuantities = this.defineEnemyQuantities;
    }else{
      //this.defineEnemyQuantities = this.enemyQuantities.defineEnemyQuantities;
      this.chargeControl();
    }
  }

  chargeControl(){
    this.enemyNormalRange = null;
    this.enemyErraticRange = null;
    this._defineEnemyQuantities = this.enemyQuantities.defineEnemyQuantities;

    if(this._defineEnemyQuantities){
      if(this.enemyQuantities.normalEnemy  !== null){
        this.enemyNormalRange = this.enemyQuantities.normalEnemy;
      }
      if(this.enemyQuantities.erraticEnemy !== null){
        this.enemyErraticRange = this.enemyQuantities.erraticEnemy;
      }
    }
    if(this.mapParameters.enemyDefinitions !== null && this.mapParameters.enemyDefinitions.defineEnemyCandidates){
      this.normalEnemyListQuantity  = this.mapParameters.enemyDefinitions.normalEnemyCandidatesQuantities;
      this.erraticEnemyListQuantity = this.mapParameters.enemyDefinitions.erraticEnemyCandidatesQuantities;
      this.buttonOptionList = this.buttonOpionListWithSync;
    }else{
      this.normalEnemyListQuantity  = 0;
      this.erraticEnemyListQuantity = 0;
      this.buttonOptionList = this.buttonOpionListWithoutSync;
    }
  }

  setSync(sync: boolean){
    if(sync){
      this.enemyQuantities.defineEnemyQuantities = sync;
      this._defineEnemyQuantities = this.enemyQuantities.defineEnemyQuantities;
    }
    this.enemyNormalRange.boardSync  =  sync;
    this.enemyErraticRange.boardSync = sync;
    this.buttonOptionList = sync ? this.buttonOpionListWithSync : this.buttonOpionListWithoutSync;
  
  }
}
