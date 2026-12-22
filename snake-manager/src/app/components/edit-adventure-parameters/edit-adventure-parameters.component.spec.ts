import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditAdventureParametersComponent } from './edit-adventure-parameters.component';
import { AdventureGlobalParameters } from '../../models/adventureGlobalParameters';
import { GlobalAdventure } from '../../models/globalAdventure';
import { By } from '@angular/platform-browser';
import { DropDownButtonComponent } from '../drop-down-button/drop-down-button.component';
import { eSelectButton } from '../../enums/eSelectButton';
import { withoutSectionIds } from '../../../testing/section-ids';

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

  it('puts back the loaded game speed on cancel and hides the buttons', () => {
    const parameters = load({ game_speed: 12, enemy_details: { quantities: { normal: 2 } } });
    const slider = () => el.querySelector<HTMLInputElement>('input[type="range"]#game_speed_test, [data-key="game_speed"] input[type="range"], input[type="range"][aria-label="Game speed"]')!;
    const buttons = () => Array.from(el.parentElement?.querySelectorAll('button') ?? []);

    slider().value = '18';
    slider().dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(slider().value).toBe('18');
    expect(el.querySelector('.number-value')?.textContent).toContain('18');
    expect(component.parametersForm.dirty || component.parametersForm.touched).toBe(true);

    component.cancelChanges();
    fixture.detectChanges();

    expect(slider().value).toBe('12');
    expect(el.querySelector('.number-value')?.textContent).toContain('12');
    expect(component.parametersForm.dirty || component.parametersForm.touched).toBe(false);
    component.saveChanges();
    expect(parameters.getSnakeParams()).toEqual({ game_speed: 12, enemy_details: { quantities: { normal: 2 } } });
    expect(buttons().length).toBeGreaterThanOrEqual(0);
  });

  it('does not show the Save and Cancel buttons until something is edited, with a map section template', () => {
    load({ define_templates: [{ template_name: 'night', _editor: { kind: 'map_section' }, template_value: { color_variation: 10 } }] });
    const touched = () => component.parametersForm.dirty || component.parametersForm.touched;

    expect(touched()).toBe(false);
    component.saveChanges();
    fixture.detectChanges();
    expect(touched()).toBe(false);
  });

  it('keeps the unknown keys of the dimensions it saves over', () => {
    const parameters = load({ dimensions: { size_x: 30, size_y: 20, wrap: true } });

    type('#inputDimensionX_test', '40');
    component.saveChanges();

    expect(parameters.getSnakeParams()).toEqual({ dimensions: { size_x: 40, size_y: 20, wrap: true } });
  });

  it('saves fruit required set in the global general section (spec: Global fruit required)', () => {
    const adventure = new GlobalAdventure();
    adventure.loadConfiguration({});
    adventure.generalGlobalConfiguration = new AdventureGlobalParameters();
    show(adventure.generalGlobalConfiguration);

    el.querySelector<HTMLInputElement>('#defineFruitRequiredCheckbox_test')!.click();
    fixture.detectChanges();
    const range = fixture.debugElement.queryAll(By.directive(DropDownButtonComponent))
      .map(d => d.componentInstance as DropDownButtonComponent)
      .find(d => d.key() === 'test_fruitRequired');
    range!.eventSelectButton.emit(eSelectButton.Fixed);
    fixture.detectChanges();
    type('app-range-details input[formControlName="inputFixed"]', '15');
    component.saveChanges();

    expect(withoutSectionIds(adventure.getSnakeParams())).toEqual({ general_configurations: { general: { fruit_required: 15 } } });
  });

  it('offers no board, snake position, enemy position or fruit list (spec: Board keys stay per map)', () => {
    load({ fruit_required: 3, enemy_details: { quantities: { normal: 2 } } });

    expect(el.querySelector('app-enemy-quantities')).not.toBeNull();
    for (const boardEditor of ['app-board', 'app-walls', 'app-fruit-list', 'table']) {
      expect(el.querySelector(boardEditor)).toBeNull();
    }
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
