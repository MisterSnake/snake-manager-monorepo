import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MapParameters } from '../../models/mapParameters';
import { testImports, testProviders } from '../../../testing/test-setup';
import { EditMapParametersComponent } from './edit-map-parameters.component';
import { By } from '@angular/platform-browser';
import { SectionParametersComponent } from '../section-parameters/section-parameters.component';

/** Renders the editor with its real children (no NO_ERRORS_SCHEMA), as the app does. */
describe('EditMapParametersComponent with real children', () => {
  let fixture: ComponentFixture<EditMapParametersComponent>;
  let component: EditMapParametersComponent;
  let el: HTMLElement;

  async function settle(){
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const alerts = () => Array.from(el.querySelectorAll('.alert-danger')).map(a => a.textContent?.replace(/\s+/g, ' ').trim());

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditMapParametersComponent, ...testImports],
      providers: testProviders,
    }).compileComponents();
    const params = new MapParameters();
    params.loadConfiguration({
      fruit_required: 10,
      simultaneous_fruits: 5,
      walls: Array.from({length: 20}, () => Array.from({length: 35}, () => 0)),
      fruit_list: [{ x: 1, y: 1 }, { x: 2, y: 3 }],
      enemy_details: { quantities: { normal: 3 } }
    });
    fixture = TestBed.createComponent(EditMapParametersComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.componentRef.setInput('key', 'map_general');
    fixture.componentRef.setInput('title', 'General');
    fixture.componentRef.setInput('description', '');
    fixture.componentRef.setInput('isGeneral', true);
    fixture.componentRef.setInput('mapParameters', params);
    await settle();
  });

  it('loads saved values as a valid form, so they can be saved', async () => {
    component.mapParameterForm.markAsTouched();
    await settle();

    expect(component.mapParameterForm.valid).toBe(true);
    expect(alerts()).toEqual([]);
  });

  it('shows a validation message when a value is cleared and hides it when fixed', async () => {
    const section = fixture.debugElement.query(By.directive(SectionParametersComponent)).componentInstance as SectionParametersComponent;
    const fruit = section.form.controls.fruitRequiredGroup.controls.inputFixed;
    if (!fruit) {
      throw new Error('loading a fixed fruit-required value should create inputFixed');
    }

    fruit.setValue(null); // what a cleared type="number" input produces
    fruit.markAsTouched();
    await settle();
    expect(alerts()).toEqual(['Fruit Required is required.']);

    fruit.setValue(10);
    await settle();
    expect(alerts()).toEqual([]);
  });

  it('shows templated values read-only with a badge and saves them unchanged', async () => {
    const params = new MapParameters();
    const configuration = {
      game_speed: { template: 'speed' }, fruit_required: { template: 'required' }, simultaneous_fruits: 2,
      on_die: { base_template: 'soft' }
    };
    params.loadConfiguration(configuration);
    fixture.componentRef.setInput('mapParameters', params);
    await settle();

    const badges = Array.from(el.querySelectorAll('.templated-badge')).map(b => b.textContent);
    expect(badges).toEqual(['Set by template "speed"', 'Set by template "required"', 'Set by template "soft"']);
    expect(el.querySelector('#define_game_speed_map_general')).toBeNull();
    expect(el.querySelector('#defineFruitRequiredCheckbox_map_general')).toBeNull();

    component.saveChanges();
    expect(params.getSnakeParams()).toEqual(configuration);
  });
});
