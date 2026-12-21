import { Component, ChangeDetectionStrategy, DestroyRef, computed, effect, input, signal, untracked, inject } from '@angular/core';
import { eSelectButton } from 'src/app/enums/eSelectButton';
import { FormGroup, NonNullableFormBuilder } from '@angular/forms';
import { EnemyDefinitions } from 'src/app/models/enemyDefinitions';
import { SectionParameters } from 'src/app/models/sectionParameters';
import { Quantity } from 'src/app/models/quantity';
import { Observable, Subject } from 'rxjs';
import { EventBusService } from 'src/app/services/event-bus.service';
import { eEmitEvent } from 'src/app/enums/eEmitEvent';

import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RangeControls, RangeDetailsComponent } from '../range-details/range-details.component';
import { TemplatedBadgeComponent } from '../templated-badge/templated-badge.component';

/** The groups this component adds to the `enemyQuantitiesInput` group it receives, one per range-details child. */
export interface EnemyQuantitiesControls {
  normalGroup?: FormGroup<RangeControls>;
  erraticGroup?: FormGroup<RangeControls>;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, ReactiveFormsModule, RangeDetailsComponent, TemplatedBadgeComponent],
  selector: 'app-enemy-quantities',
  templateUrl: './enemy-quantities.component.html',
  styleUrls: ['./enemy-quantities.component.css']
})
export class EnemyQuantitiesComponent {
   private _formBuilder = inject(NonNullableFormBuilder);
   private _EventBus = inject(EventBusService);
 


   readonly key = input.required<string>();
   readonly enemyQuantitiesInput = input.required<FormGroup<EnemyQuantitiesControls>>();
   readonly section = input.required<SectionParameters>();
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
      this._enemyNormalRangeFormGroup = this._formBuilder.group<RangeControls>({});
      this.enemyQuantitiesInput().addControl('normalGroup',this._enemyNormalRangeFormGroup);
     }
     return this._enemyNormalRangeFormGroup;
   }

   private _enemyErraticRangeFormGroup : FormGroup<RangeControls> | null = null;
   get enemyErraticRangeGroup(): FormGroup<RangeControls>{
     if(this._enemyErraticRangeFormGroup === null){
      this._enemyErraticRangeFormGroup = this._formBuilder.group<RangeControls>({});
      this.enemyQuantitiesInput().addControl('erraticGroup',this._enemyErraticRangeFormGroup);
     }
     return this._enemyErraticRangeFormGroup;
   }

   readonly normalEnemyListQuantity  = signal(0);
   readonly erraticEnemyListQuantity = signal(0);

   buttonOptionListWithSync = [eSelectButton.Fixed, eSelectButton.Range, eSelectButton.Free, eSelectButton.None, eSelectButton.BoardSync]
   buttonOptionListWithoutSync = [eSelectButton.Fixed, eSelectButton.Range, eSelectButton.Free, eSelectButton.None]
   readonly buttonOptionList = signal(this.buttonOptionListWithoutSync);

   readonly defaultSelection = computed(() => this.syncQuantities() ? eSelectButton.BoardSync: eSelectButton.Free);

  /** The amounts set by a template or a calculation that the author cleared, forgotten on save. */
  private readonly cleared = signal<ReadonlySet<'normal' | 'erratic'>>(new Set());

  /** The kept value of a type's amount, unless it was cleared. */
  keptQuantity(type: 'normal' | 'erratic'): unknown {
    return this.cleared().has(type) ? undefined : this.enemyQuantities().quantitiesTemplated[type];
  }

  clearKept(type: 'normal' | 'erratic'): void {
    this.cleared.update(types => new Set([...types, type]));
    this.enemyQuantitiesInput().markAsTouched();
  }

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
      untracked(() => this.loadControls());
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
      this.cleared().forEach(type => delete enemyQuantities.quantitiesTemplated[type]);
      this.cleared.set(new Set());
      enemyQuantities.normalEnemy = this.enemyNormalRange();
      enemyQuantities.erraticEnemy = this.enemyErraticRange();
      enemyQuantities.defineEnemyQuantities = this.defineEnemyQuantities();
    }else{
      //this.defineEnemyQuantities = this.enemyQuantities.defineEnemyQuantities;
      this.loadControls();
    }
  }

  loadControls(){
    this.cleared.set(new Set());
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
    const section = this.section();
    if(section.enemyDefinitions !== null && section.enemyDefinitions.defineEnemyCandidates){
      this.normalEnemyListQuantity.set(section.enemyDefinitions.normalEnemyCandidatesQuantities);
      this.erraticEnemyListQuantity.set(section.enemyDefinitions.erraticEnemyCandidatesQuantities);
      this.buttonOptionList.set(this.buttonOptionListWithSync);
    }else{
      this.normalEnemyListQuantity.set(0);
      this.erraticEnemyListQuantity.set(0);
      this.buttonOptionList.set(this.buttonOptionListWithoutSync);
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
    this.buttonOptionList.set(sync ? this.buttonOptionListWithSync : this.buttonOptionListWithoutSync);
  
  }
}
