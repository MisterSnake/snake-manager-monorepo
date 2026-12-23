import { NEVER, of } from 'rxjs';
import { GlobalAdventure } from '../../models/globalAdventure';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { JsonViewerComponent } from './json-viewer.component';

describe('JsonViewerComponent', () => {
  let component: JsonViewerComponent;
  let fixture: ComponentFixture<JsonViewerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [JsonViewerComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(JsonViewerComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('configuration', new GlobalAdventure());
    fixture.componentRef.setInput('events', NEVER);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('does not show the content of graphic templates (spec: graphic-templates, The JSON is not shown)', () => {
    const graphic = { template_name: 'gem', _editor: { kind: 'graphic_item' }, template_value: { animation: [] } };
    fixture.componentRef.setInput('events', of({ general_configurations: { general: { lives: 3, define_templates: [graphic] } } }));
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent!;
    expect(text).toContain('gem');
    expect(text).toContain('lives');
    expect(text).not.toContain('animation');
  });
});
