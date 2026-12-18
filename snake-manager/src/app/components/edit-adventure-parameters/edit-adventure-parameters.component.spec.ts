import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditAdventureParametersComponent } from './edit-adventure-parameters.component';
import { AdventureGlobalParameters } from '../../models/adventureGlobalParameters';

describe('EditAdventureParametersComponent', () => {
  let component: EditAdventureParametersComponent;
  let fixture: ComponentFixture<EditAdventureParametersComponent>;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditAdventureParametersComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  function show(parameters: AdventureGlobalParameters) {
    fixture.componentRef.setInput('globalParameters', parameters);
    fixture.detectChanges();
  }

  function load(configuration: object): AdventureGlobalParameters {
    const parameters = new AdventureGlobalParameters();
    parameters.loadConfiguration(configuration);
    show(parameters);
    return parameters;
  }

  function type(selector: string, value: string) {
    const input = el.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  }

  beforeEach(() => {
    fixture = TestBed.createComponent(EditAdventureParametersComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.componentRef.setInput('globalParameters', new AdventureGlobalParameters());
    fixture.componentRef.setInput('isGeneral', true);
    fixture.componentRef.setInput('title', 'General');
    fixture.componentRef.setInput('description', '');
    fixture.componentRef.setInput('key', 'test');
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the loaded values and saves them back unchanged', () => {
    const configuration = { game_speed: 12, difficulty: 2, finish_game_when: { quantity_maps: 4 }, dimensions: { size_x: 30, size_y: 20 } };
    const parameters = load(configuration);

    expect(el.querySelector<HTMLInputElement>('#define_game_speed_test')!.checked).toBe(true);
    expect(el.querySelector<HTMLInputElement>('#inputDimensionX_test')!.value).toBe('30');

    component.saveChanges();
    expect(parameters.getSnakeParams()).toEqual(configuration);
  });

  it('keeps the unknown keys of the dimensions it saves over', () => {
    const parameters = load({ dimensions: { size_x: 30, size_y: 20, wrap: true } });

    type('#inputDimensionX_test', '40');
    component.saveChanges();

    expect(parameters.getSnakeParams()).toEqual({ dimensions: { size_x: 40, size_y: 20, wrap: true } });
  });

  it('shows templated fields read-only with a badge and saves them unchanged', () => {
    const configuration = {
      game_speed: { template: 'speed' }, difficulty: 2, finish_game_when: { quantity_maps: { template: 'maps' } },
      dimensions: { size_x: { template: 'width' }, size_y: 20 }
    };
    const parameters = load(configuration);

    const badges = Array.from(el.querySelectorAll('.templated-badge')).map(b => b.textContent);
    expect(badges).toEqual(['Set by template "maps"', 'Set by template "speed"', 'Set by template "width"']);
    expect(el.querySelector('#define_game_speed_test')).toBeNull();
    expect(el.querySelector('#define_difficulty_test')).not.toBeNull();

    component.saveChanges();
    expect(parameters.getSnakeParams()).toEqual(configuration);
  });
});
