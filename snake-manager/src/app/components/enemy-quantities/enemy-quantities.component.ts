import { Component, ChangeDetectionStrategy, DestroyRef, computed, effect, input, signal, untracked, inject } from '@angular/core';
import { eSelectButton } from 'src/app/enums/eSelectButton';
import { FormGroup, NonNullableFormBuilder } from '@angular/forms';
import { EnemyDefinitions } from 'src/app/models/enemyDefinitions';
import { MapParameters } from 'src/app/models/mapParameters';
import { Quantity } from 'src/app/models/quantity';
import { Observable, Subject } from 'rxjs';
import { EventBusService } from 'src/app/services/event-bus.service';
import { eEmitEvent } from 'src/app/enums/eEmitEvent';

import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RangeControls, RangeDetailsComponent } from '../range-details/range-details.component';

/** The groups this component adds to the `enemyQuantitiesInput` group it receives, one per range-details child. */
export interface EnemyQuantitiesControls {
  normalGroup?: FormGroup<RangeControls>;
  erraticGroup?: FormGroup<RangeControls>;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, ReactiveFormsModule, RangeDetailsComponent],
  selector: 'app-enemy-quantities',
  templateUrl: './enemy-quantities.component.html',
  styleUrls: ['./enemy-quantities.component.css']
})
export class EnemyQuantitiesComponent {
   private _formBulder = inject(NonNullableFormBuilder);
   private _EventBus = inject(EventBusService);
 


   readonly key = input.required<string>();
   readonly enemyQuantitiesInput = input.required<FormGroup<EnemyQuantitiesControls>>();
   readonly mapParameters = input.required<MapParameters>();
   readonly enemyQuantities = input.required<EnemyDefinitions>();

   readonly syncQuantities = signal(false);

   readonly events = input.required<Observable<boolean>>(); 
   readonly eventSyncObservable = input.required<Observable<boolean>>();

   eventSave : Subject<boolean> = new Subject<boolean>();
   // Stable reference for the template: asObservable() would create a new one on every check.
   readonly eventSave$ = this.eventSave.asObservable();

   readonly defineEnemyQuantities = signal(false);

   // Called when the user toggles the checkbox.
   setDefineEnemyQuantities(value: boolean){
    this.enemyQuantitiesInput().markAsTouched();
    this.defineEnemyQuantities.set(value);
   }

   readonly enemyNormalRange = signal<Quantity>(new Quantity());
   readonly enemyErraticRange = signal<Quantity>(new Quantity());

  private _enemyNormalRangeFormGroup : FormGroup<RangeControls> | null = null;
   get enemyNormalRangeGroup(): FormGroup<RangeControls>{
     if(this._enemyNormalRangeFormGroup === null){
      this._enemyNormalRangeFormGroup = this._formBulder.group<RangeControls>({});
      this.enemyQuantitiesInput().addControl('normalGroup',this._enemyNormalRangeFormGroup);
     }
     return this._enemyNormalRangeFormGroup;
   }

   private _enemyErraticRangeFormGroup : FormGroup<RangeControls> | null = null;
   get enemyErraticRangeGroup(): FormGroup<RangeControls>{
     if(this._enemyErraticRangeFormGroup === null){
      this._enemyErraticRangeFormGroup = this._formBulder.group<RangeControls>({});
      this.enemyQuantitiesInput().addControl('erraticGroup',this._enemyErraticRangeFormGroup);
     }
     return this._enemyErraticRangeFormGroup;
   }

   readonly normalEnemyListQuantity  = signal(0);
   readonly erraticEnemyListQuantity = signal(0);

   buttonOpionListWithSync = [eSelectButton.Fixed, eSelectButton.Range, eSelectButton.Free, eSelectButton.None, eSelectButton.BoardSync]
   buttonOpionListWithoutSync = [eSelectButton.Fixed, eSelectButton.Range, eSelectButton.Free, eSelectButton.None]
   readonly buttonOptionList = signal(this.buttonOpionListWithoutSync);

   readonly defaultSelection = computed(() => this.syncQuantities() ? eSelectButton.BoardSync: eSelectButton.Free);

  constructor() {
    const normalSubscription = this._EventBus.on(eEmitEvent.changeBoardDefinedNormalEnemies, (x: number)=> this.normalEnemyListQuantity.set(x));
    const erraticSubscription = this._EventBus.on(eEmitEvent.changeBoardDefinedRandomEnemies, (x: number)=> this.erraticEnemyListQuantity.set(x));
    inject(DestroyRef).onDestroy(() => {
      normalSubscription.unsubscribe();
      erraticSubscription.unsubscribe();
    });

    // Reload the controls whenever different enemy definitions are received.
    effect(() => {
      this.enemyQuantities();
      untracked(() => this.chargeControl());
    });
    // Follow the save/cancel and sync events of the current inputs; unsubscribe when they change or on destroy.
    effect(onCleanup => {
      const subscription = this.events().subscribe((value) => untracked(() => this.saveForm(value)));
      onCleanup(() => subscription.unsubscribe());
    });
    effect(onCleanup => {
      const subscription = this.eventSyncObservable().subscribe((value) => untracked(() => this.setSync(value)));
      onCleanup(() => subscription.unsubscribe());
    });
   }

  saveForm(value: boolean){
    
    this.eventSave.next(value);
    if(value){
      const enemyQuantities = this.enemyQuantities();
      enemyQuantities.normalEnemy = this.enemyNormalRange();
      enemyQuantities.erraticEnemy = this.enemyErraticRange();
      enemyQuantities.defineEnemyQuantities = this.defineEnemyQuantities();
    }else{
      //this.defineEnemyQuantities = this.enemyQuantities.defineEnemyQuantities;
      this.chargeControl();
    }
  }

  chargeControl(){
    const enemyQuantities = this.enemyQuantities();
    let normalRange = new Quantity();
    let erraticRange = new Quantity();
    this.defineEnemyQuantities.set(enemyQuantities.defineEnemyQuantities);

    if(enemyQuantities.defineEnemyQuantities){
      if(enemyQuantities.normalEnemy  !== null){
        normalRange = enemyQuantities.normalEnemy;
      }
      if(enemyQuantities.erraticEnemy !== null){
        erraticRange = enemyQuantities.erraticEnemy;
      }
    }
    this.enemyNormalRange.set(normalRange);
    this.enemyErraticRange.set(erraticRange);
    const mapParameters = this.mapParameters();
    if(mapParameters.enemyDefinitions !== null && mapParameters.enemyDefinitions.defineEnemyCandidates){
      this.normalEnemyListQuantity.set(mapParameters.enemyDefinitions.normalEnemyCandidatesQuantities);
      this.erraticEnemyListQuantity.set(mapParameters.enemyDefinitions.erraticEnemyCandidatesQuantities);
      this.buttonOptionList.set(this.buttonOpionListWithSync);
    }else{
      this.normalEnemyListQuantity.set(0);
      this.erraticEnemyListQuantity.set(0);
      this.buttonOptionList.set(this.buttonOpionListWithoutSync);
    }
  }

  setSync(sync: boolean){
    if(sync){
      const enemyQuantities = this.enemyQuantities();
      enemyQuantities.defineEnemyQuantities = sync;
      this.defineEnemyQuantities.set(enemyQuantities.defineEnemyQuantities);
    }
    this.enemyNormalRange().boardSync  =  sync;
    this.enemyErraticRange().boardSync = sync;
    this.buttonOptionList.set(sync ? this.buttonOpionListWithSync : this.buttonOpionListWithoutSync);
  
  }
}
