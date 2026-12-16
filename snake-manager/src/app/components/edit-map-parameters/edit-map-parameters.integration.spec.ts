import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MapParameters } from '../../models/mapParameters';
import { testImports, testProviders } from '../../../testing/test-setup';
import { EditMapParametersComponent } from './edit-map-parameters.component';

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
    params.chargeConfiguration({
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
    const fruit = component.fruitRequiredFormGroup.controls.inputFixed;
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
});
