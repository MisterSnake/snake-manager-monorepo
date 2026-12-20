import { TestBed } from '@angular/core/testing';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { GlobalAdventure } from '../../models/globalAdventure';
import { MapEditorComponent } from './map-editor.component';

describe('MapEditorComponent when the adventure is rebuilt', () => {
  it('keeps editing the same map of the new adventure', () => {
    TestBed.configureTestingModule({ imports: [MapEditorComponent, ...testImports], providers: [...testProviders], schemas: testSchemas });
    TestBed.overrideComponent(MapEditorComponent, { set: { imports: [], template: '' } });
    const load = (configuration: object) => {
      const adventure = new GlobalAdventure();
      adventure.loadConfiguration(configuration);
      return adventure;
    };
    const first = load({ custom_maps: [{ name: 'a' }, { name: 'b', general: { game_speed: 5 } }] });
    const fixture = TestBed.createComponent(MapEditorComponent);
    fixture.componentRef.setInput('globalAdventure', first);
    fixture.componentInstance.setSelectedMap(first.mapList![1]);
    fixture.detectChanges();

    const second = load(first.getSnakeParams());
    fixture.componentRef.setInput('globalAdventure', second);
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedMap()).toBe(second.mapList![1]);
    expect(fixture.componentInstance.tabsInformation.get('general')!.mapParameters).toBe(second.mapList![1].parametersGeneral);
  });
});
