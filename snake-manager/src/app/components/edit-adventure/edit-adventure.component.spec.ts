import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { EditAdventureComponent } from './edit-adventure.component';
import { eEmitEvent } from 'src/app/enums/eEmitEvent';
import { EmitEvent } from 'src/app/models/EmitEvent';
import { EventBusService } from 'src/app/services/event-bus.service';
import { AdventureService } from 'src/app/services/adventure.service';
import { EngineLoaderService } from 'src/app/engine/engine-loader.service';
import { withoutSectionIds } from '../../../testing/section-ids';

/** No engine in these specs: the configuration check finds nothing (degraded mode). */
const noEngine = { provide: EngineLoaderService, useValue: { loadConfigurationTools: () => Promise.resolve(null) } };

describe('EditAdventureComponent', () => {
  let component: EditAdventureComponent;
  let fixture: ComponentFixture<EditAdventureComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditAdventureComponent, ...testImports],
      providers: [...testProviders, noEngine],
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(EditAdventureComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('EditAdventureComponent load and save', () => {
  function setup(configuration: object) {
    const updateAdventure = vi.fn().mockReturnValue(of({}));
    const adventureService = {
      getStoredAdventure: vi.fn().mockReturnValue(of({ _id: 'abc', name: 'A', description: '', configuration })),
      updateAdventure,
    };
    TestBed.configureTestingModule({
      imports: [EditAdventureComponent, ...testImports],
      providers: [
        noEngine,
        ...testProviders,
        { provide: AdventureService, useValue: adventureService },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'abc' })) } },
      ],
      schemas: testSchemas
    });
    const fixture = TestBed.createComponent(EditAdventureComponent);
    fixture.detectChanges();
    return { component: fixture.componentInstance, updateAdventure };
  }

  // Review item 14: loading used to replace the general config with the empty general tab
  it('keeps general_configurations when saving', () => {
    const general_configurations = {
      general: { game_speed: 5, difficulty: 2, finish_game_when: { quantity_maps: 3 } },
      desktop: { game_speed: 7 },
    };
    const { component, updateAdventure } = setup({ general_configurations, custom_maps: [] });

    component.generateAndSaveJson();

    expect(updateAdventure).toHaveBeenCalledTimes(1);
    const savedParams = updateAdventure.mock.calls[0][3];
    expect(withoutSectionIds(savedParams).general_configurations).toEqual(general_configurations);
  });

  it('does not add general_configurations when the adventure has none', () => {
    const { component, updateAdventure } = setup({ custom_maps: [] });

    component.generateAndSaveJson();

    const savedParams = updateAdventure.mock.calls[0][3];
    // only the global section's id is added
    expect(withoutSectionIds(savedParams)).not.toHaveProperty('general_configurations');
  });

  it('changes a public template version without saving, until saved or cancelled', () => {
    const custom_maps = [{ _editor: { id: 'm1' }, general: { default_strategy_item_fail: { public_template: 'v1' } } }];
    const { component, updateAdventure } = setup({ custom_maps });
    const events = TestBed.inject(EventBusService);
    const uses = () => JSON.stringify(component.globalAdventure()!.getSnakeParams());
    const replace = () => events.emit(new EmitEvent(eEmitEvent.replacePublicTemplate, { mapIndex: 0, from: 'v1', to: 'v2' }));

    replace();
    expect(uses()).toContain('"public_template":"v2"');
    events.emit(new EmitEvent(eEmitEvent.discardReplacements, null));
    expect(uses()).toContain('"public_template":"v1"');
    expect(updateAdventure).not.toHaveBeenCalled();

    replace();
    events.emit(new EmitEvent(eEmitEvent.updateJson, null));
    expect(JSON.stringify(updateAdventure.mock.calls[0][3])).toContain('"public_template":"v2"');
    // saved: there is nothing left to cancel
    events.emit(new EmitEvent(eEmitEvent.discardReplacements, null));
    expect(uses()).toContain('"public_template":"v2"');
  });
});
