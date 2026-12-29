import { ChangeDetectorRef, Component, OnInit, ChangeDetectionStrategy, DestroyRef, computed, signal, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Adventure } from '../../models/adventure';
import { GlobalAdventure } from 'src/app/models/globalAdventure';
import { AdventureGlobalParameters } from 'src/app/models/adventureGlobalParameters';
import { EventBusService } from 'src/app/services/event-bus.service';
import { eEmitEvent } from 'src/app/enums/eEmitEvent';
import { AdventureService, loadPlayableConfiguration } from 'src/app/services/adventure.service';
import { GamePlayerService } from 'src/app/services/game-player.service';
import { BehaviorSubject, EMPTY } from 'rxjs';
import { EmitEvent } from 'src/app/models/EmitEvent';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs/operators';
import { ToastrService } from 'ngx-toastr';

import { AdventurePreviewComponent } from '../adventure-preview/adventure-preview.component';
import { JsonViewerComponent } from '../json-viewer/json-viewer.component';
import { MapEditorComponent } from '../map-editor/map-editor.component';
import { EditAdventureParametersComponent } from '../edit-adventure-parameters/edit-adventure-parameters.component';
import { SectionFallback } from '../section-parameters/section-context';
import { applyTemplateRenames } from 'src/app/variables/template-registry';
import { applyConversion } from 'src/app/variables/template-conversion';
import { AdventureContext, PublicReplacement, applyReplacements } from 'src/app/variables/adventure-context';
import { DiscardChangesDialogComponent } from '../discard-changes-dialog/discard-changes-dialog.component';
import { PublicTemplateService } from 'src/app/services/public-template.service';
import { collectPublicReferences } from 'src/app/models/templateUse';
import { UnusedGraphicsService } from 'src/app/services/unused-graphics.service';
import { UserTemplateService } from 'src/app/services/user-template.service';
import { HttpErrorResponse } from '@angular/common/http';
import { MenuArtComponent, MenuPicture } from '../menu-art/menu-art.component';


type AdventureTabKey = 'general' | 'desktop' | 'mobile';

type PanelKey = 'details' | 'global' | 'maps' | 'json';

interface AdventureTab {
  active: boolean;
  globalParameters: AdventureGlobalParameters | null;
  isGeneral: boolean;
  art: MenuPicture;
  title: string;
  description: string;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MenuArtComponent, AdventurePreviewComponent, DiscardChangesDialogComponent, EditAdventureParametersComponent, JsonViewerComponent, MapEditorComponent, RouterLink],
  selector: 'app-edit-adventure',
  templateUrl: './edit-adventure.component.html',
  styleUrls: ['./edit-adventure.component.css'],
  providers: [AdventureContext]
})



export class EditAdventureComponent implements OnInit {
 private _destroyRef = inject(DestroyRef);
 private _changeDetector = inject(ChangeDetectorRef);
 private _eventBus = inject(EventBusService);
 private _adventureService = inject(AdventureService);
 private _activatedRoute = inject(ActivatedRoute);
 private _toastr = inject(ToastrService);
 private _context = inject(AdventureContext);
 private _userTemplates = inject(UserTemplateService);
 private _publicTemplates = inject(PublicTemplateService);
 private _unusedGraphics = inject(UnusedGraphicsService);
 private _player = inject(GamePlayerService);


 readonly adventure = signal<Adventure | null>(null);

  /** The parts of the page, one open at a time. The maps are the main one. */
  readonly panels: readonly { key: PanelKey; title: string; about: string; art: MenuPicture | null; icon: string | null }[] = [
    { key: 'details', title: 'Description', about: 'Name, description and publishing', art: 'adventure', icon: null },
    { key: 'global', title: 'Global parameters', about: 'What applies to every map', art: 'all-devices', icon: null },
    { key: 'maps', title: 'Map editor', about: "Each map's board and rules", art: 'map', icon: null },
    { key: 'json', title: 'JSON result', about: 'The configuration the game reads', art: null, icon: 'fa-code' }
  ];
  readonly openPanel = signal<PanelKey>('maps');

  eventGenerateJson : BehaviorSubject<object> = new BehaviorSubject<object>({}); 
  // Stable reference for the template: asObservable() would create a new one on every check.
  readonly eventGenerateJson$ = this.eventGenerateJson.asObservable();
 // eventUpdateComplete: Subject<boolean> = new Subject<boolean>();

  
   tabsInformation = new Map<AdventureTabKey, AdventureTab>(
  [
    ['general', 
    { 
      active : true, 
      globalParameters : new AdventureGlobalParameters(), 
      isGeneral: true, 
      art: 'all-devices',
      title:'General Device',
      description:`General device configuration applies to all devices. 
      This configuration will be overwritten by specific device configurations and
      by the configurations of the individual maps
      `
    }],
    ['desktop', 
    { active : false, 
      globalParameters : null, 
      isGeneral: false, 
      art: 'desktop',
      title:'Desktop',
      description:`Desktop configuration will only apply if the user is using a computer and not a tablet or smartphone. 
      This configuration will be overwritten by the general and desktop configurations defined for each map.
      `
    }], 
    ['mobile', 
    { active : false, 
      globalParameters : null, 
      isGeneral:false, 
      art: 'mobile',
      title:'Mobile',
      description:`Mobile configuration will only apply if the user is using either a tablet or a smartphone.
      This configuration will be overwritten by the general and mobile configurations defined for each map.
      `
    }]
  ]);


  tabsArray : [AdventureTabKey, AdventureTab][]= Array.from(this.tabsInformation.entries());

  /** Every key is set when the map is built. */
  private tab(key: AdventureTabKey): AdventureTab {
    const tab = this.tabsInformation.get(key);
    if(tab === undefined){
      throw new Error(`missing tab ${key}`);
    }
    return tab;
  }

  // Built once per loaded adventure (see ngOnInit), never lazily from a getter.
  readonly globalAdventure = signal<GlobalAdventure | null>(null);

  /** The sections the game reads after each global section: the general one after a device one. */
  readonly fallbacks = computed((): Record<AdventureTabKey, readonly SectionFallback[]> => {
    const general = this.globalAdventure()?.generalGlobalConfiguration ?? null;
    const afterDevice = general === null ? [] : [{ source: "the adventure's general section", section: general }];
    return { general: [], desktop: afterDevice, mobile: afterDevice };
  });

  private buildGlobalAdventure(configuration: unknown): GlobalAdventure {
    const global = new GlobalAdventure();
    global.loadConfiguration(configuration);
    // The tabs edit the loaded model's own objects. Assigning the tabs onto the model instead
    // would replace the loaded config with empty objects and drop it on the next save.
    // The general tab always needs an object; an empty one serializes to nothing.
    global.generalGlobalConfiguration ??= new AdventureGlobalParameters();
    // and so does the tab on screen, when the editors are reloaded on a device one
    if(this.tab('desktop').active){
      global.desktopGlobalConfiguration ??= new AdventureGlobalParameters();
    }
    if(this.tab('mobile').active){
      global.mobileGlobalConfiguration ??= new AdventureGlobalParameters();
    }
    this.tab('general').globalParameters = global.generalGlobalConfiguration;
    this.tab('desktop').globalParameters = global.desktopGlobalConfiguration;
    this.tab('mobile').globalParameters = global.mobileGlobalConfiguration;
    return global;
  }

  ngOnInit(): void {
    // Registered once for the lifetime of the component, not once per route emission
    const updateJsonSubscription = this._eventBus.on(eEmitEvent.updateJson, () => this.generateAndSaveJson());
    this._destroyRef.onDestroy(() => updateJsonSubscription.unsubscribe());
    const replaceSubscription = this._eventBus.on(eEmitEvent.replacePublicTemplate, replacement => this.replacePublicTemplate(replacement));
    const discardSubscription = this._eventBus.on(eEmitEvent.discardReplacements, () => this.discardReplacements());
    this._destroyRef.onDestroy(() => {
      replaceSubscription.unsubscribe();
      discardSubscription.unsubscribe();
    });

    // switchMap drops an in-flight request when the id changes, so a slow response can't overwrite a newer one
    this._activatedRoute.paramMap.pipe(
      takeUntilDestroyed(this._destroyRef),
      switchMap(paramMap => {
        const id = paramMap.get('id');
        return id === null ? EMPTY : this._adventureService.getStoredAdventure(id);
      })
    ).subscribe({
      next: data => {
        const adventure = new Adventure(0, data.name, data.configuration ? data.configuration : {} ,false,data.description,data._id , data.date, data.ready);
        this.resetTabs();
        this.forgetReplacements();
        const global = this.buildGlobalAdventure(adventure.details);
        this.adventure.set(adventure);
        this.globalAdventure.set(global);
        const params = global.getSnakeParams();
        this.lastSaved = params;
        this._context.resetSaves();
        this._context.adventureId = adventure.dbId;
        this._context.setStored(adventure.details);
        void this._context.refresh(params);
        this.eventGenerateJson.next(params);
        // their states may have changed since they were last asked for
        void this._publicTemplates.refresh(collectPublicReferences(params));
        this._userTemplates.ensureLoaded().catch(() => this._toastr.warning('Your templates could not be loaded.'));
      },
      error: () => this._toastr.error('The adventure could not be loaded.', 'Error')
    });
  }

  // Mutates in place: tabsArray holds references to the same objects as tabsInformation
  private resetTabs(){
    this.tabsInformation.forEach((tab, key) => {
      tab.active = key === 'general';
      tab.globalParameters = key === 'general' ? new AdventureGlobalParameters() : null;
    });
  }

  /** The Description panel changed the adventure in place: the header shows its name. */
  detailsSaved(){
    this._changeDetector.markForCheck();
  }

  /** Plays the adventure as stored on the server, on top of the editor. Must run within the click (full screen). */
  play(){
    const id = this.adventure()?.dbId;
    if(id === undefined || id === null){
      return;
    }
    void this._player.play(() => loadPlayableConfiguration(this._adventureService, id), undefined, 'editor');
  }

  generateAndSaveJson(){
    const adventure = this.adventure();
    const global = this.globalAdventure();
    if(!adventure || !global || adventure.dbId === null){
      return;
    }
    let params = global.getSnakeParams();
    const renames = this._context.takeRenames();
    const conversions = this._context.takeConversions();
    if(renames.length > 0 || conversions.length > 0){
      // renamed or converted templates: their uses follow, and the editors reload the result
      params = applyConversion(applyTemplateRenames(params, renames), conversions);
      this.globalAdventure.set(this.buildGlobalAdventure(params));
    }
    // the draft is saved whatever the check finds
    void this._context.refresh(params);
    this.eventGenerateJson.next(params);
    this._context.saveStarted();
    this._adventureService.updateAdventure(adventure.dbId,null,null,params).subscribe({
      next: saved => {
        this.lastSaved = params;
        this._context.saveEnded(true);
        this._context.setStored((saved as { configuration?: unknown } | null)?.configuration ?? params);
        this.forgetReplacements();
        void this._unusedGraphics.used(this._context.takeUsedGraphics(params));
        this._eventBus.emit( new EmitEvent(eEmitEvent.saveComplete, true));
      },
      error: (error: unknown) => {
        // saveComplete is deliberately not emitted: the changes are not persisted
        this._context.saveEnded(false);
        const reason = error instanceof HttpErrorResponse && error.status === 422 ? (error.error as { message?: string } | null)?.message : undefined;
        this._toastr.error(reason ?? 'Your changes could not be saved. Please try again.', 'Save failed');
      }
    });
  }

  /** The configuration as last loaded or saved, which Cancel returns to after a failed save. */
  private lastSaved: object | null = null;

  /** The configuration as it was before the first replacement that is not saved yet. */
  private beforeReplacements: object | null = null;

  /** Points a section's uses of a public template at another version. Nothing is saved until the user saves. */
  private replacePublicTemplate(replacement: PublicReplacement): void {
    const global = this.globalAdventure();
    if(!global){
      return;
    }
    const current = global.getSnakeParams();
    this.beforeReplacements ??= current;
    this._context.replaced.update(list => [...list, replacement]);
    this.show(applyReplacements(current, [replacement]));
  }

  /** Undoes what is in the model and not saved: a failed save, or template versions changed. */
  private discardReplacements(): void {
    if(this._context.saveFailed() && this.lastSaved !== null){
      this._context.saveFailed.set(false);
      this.forgetReplacements();
      this.show(this.lastSaved);
      return;
    }
    const before = this.beforeReplacements;
    if(before !== null){
      this.forgetReplacements();
      this.show(before);
    }
  }

  private forgetReplacements(): void {
    this.beforeReplacements = null;
    this._context.replaced.set([]);
  }

  /** Reloads the editors from a changed configuration. */
  private show(configuration: object): void {
    this.globalAdventure.set(this.buildGlobalAdventure(configuration));
    void this._context.refresh(configuration);
    this.eventGenerateJson.next(configuration);
  }

  setSelectedTab(selectedTab: AdventureTabKey){

    this.tabsInformation.forEach(x => x.active = false);
    const selectedTabInfo = this.tab(selectedTab);
    selectedTabInfo.active = true;
    if(selectedTabInfo.globalParameters == null){
      selectedTabInfo.globalParameters = new AdventureGlobalParameters();
    }
    
    const global = this.globalAdventure();
    if(global === null){
      return;
    }
    global.generalGlobalConfiguration = this.tab('general').globalParameters;
    global.desktopGlobalConfiguration = this.tab('desktop').globalParameters;
    global.mobileGlobalConfiguration = this.tab('mobile').globalParameters;

  }

}
