import { TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { Subject } from 'rxjs';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { MapParameters } from '../../models/mapParameters';
import { UserTemplateService } from '../../services/user-template.service';
import { AdventureContext } from '../../variables/adventure-context';
import { SectionCommand } from './section-context';
import { SectionHostControls, SectionParametersComponent } from './section-parameters.component';

describe('Disabled user templates in use (spec: template-references)', () => {
  it('alerts on the map that uses one, and only there (Opening a map that uses a disabled template)', () => {
    TestBed.configureTestingModule({
      imports: [SectionParametersComponent, ...testImports],
      providers: [...testProviders, AdventureContext,
        { provide: EngineLoaderService, useValue: { loadConfigurationTools: () => Promise.resolve(null), loadGraphicsTools: () => Promise.resolve(null) } }],
      schemas: testSchemas
    });
    TestBed.inject(UserTemplateService).templates.set([{
      _id: 'u1', name: 'Golden', description: '', enabled: false, template_type: 'fruit_item', template: {},
      creation_date: '', modification_date: ''
    }]);
    const context = TestBed.inject(AdventureContext);
    const maps = [{ _editor: { id: 'A' }, template_dependency_list: [{ kind: 'user', id: 'u1', name: 'Golden' }] }, { _editor: { id: 'B' } }];
    context.update({ custom_maps: maps });
    context.setStored({ custom_maps: maps });

    const alerts = (mapIndex: number) => {
      const fixture = TestBed.createComponent(SectionParametersComponent);
      fixture.componentRef.setInput('section', new MapParameters());
      fixture.componentRef.setInput('scope', 'map');
      fixture.componentRef.setInput('key', 'k' + mapIndex);
      fixture.componentRef.setInput('hostGroup', new FormGroup<SectionHostControls>({}));
      fixture.componentRef.setInput('events', new Subject<SectionCommand>());
      fixture.componentRef.setInput('mapIndex', mapIndex);
      fixture.detectChanges();
      return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.disabled-template'),
        alert => alert.textContent!.replace(/\s+/g, ' ').trim());
    };

    expect(alerts(0)).toEqual(['The template "Golden" is disabled. It still works in this map, but if you remove it and save, you cannot add it again.']);
    expect(alerts(1)).toEqual([]);
  });
});
