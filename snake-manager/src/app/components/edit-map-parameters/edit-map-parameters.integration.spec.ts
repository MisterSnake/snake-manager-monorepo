import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MapParameters } from '../../models/mapParameters';
import { testImports, testProviders } from '../../../testing/test-setup';
import { EditMapParametersComponent } from './edit-map-parameters.component';
import { By } from '@angular/platform-browser';
import { SectionParametersComponent } from '../section-parameters/section-parameters.component';
import { DropDownButtonComponent } from '../drop-down-button/drop-down-button.component';
import { eSelectButton } from '../../enums/eSelectButton';
import { asRecord } from '../../utils';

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

  it('keeps the form saveable while an operation is built in the fruits required', async () => {
    const change = async (id: string, value: string) => {
      const control = el.querySelector<HTMLSelectElement | HTMLInputElement>('#' + id)!;
      control.value = value;
      control.dispatchEvent(new Event('change'));
      await settle();
    };
    const state = () => [component.mapParameterForm.valid, component.mapParameterForm.touched || component.mapParameterForm.dirty];
    const id = 'map_general_fruitRequired_fixed';

    await change(id + '_kind', 'clamp');
    expect(state()).toEqual([true, true]);
    await change(id + '_t0_type', 'if');
    expect(state()).toEqual([true, true]);
    await change(id + '_t1_number', '3');
    expect(state()).toEqual([true, true]);
  });

  it('keeps the form saveable when a loaded operation is edited, also its condition', async () => {
    const params = new MapParameters();
    params.loadConfiguration({ fruit_required: { clamp: { value: { if: { when: '{{game_is_mobile}}', then: 28, else: 21 } }, min: 3, max: 12 } } });
    fixture.componentRef.setInput('mapParameters', params);
    await settle();
    const change = async (id: string, value: string) => {
      const control = el.querySelector<HTMLSelectElement | HTMLInputElement>('#' + id)!;
      control.value = value;
      control.dispatchEvent(new Event('change'));
      await settle();
    };
    const id = 'map_general_fruitRequired_fixed';
    expect(component.mapParameterForm.touched).toBe(false);
    el.querySelector<HTMLButtonElement>('#' + id + '_toggle')!.click();
    await settle();

    await change(id + '_t2_number', '15');
    expect([component.mapParameterForm.valid, component.mapParameterForm.touched]).toEqual([true, true]);
    component.mapParameterForm.markAsUntouched();
    await change(id + '_t0_when_type', 'never');
    expect([component.mapParameterForm.valid, component.mapParameterForm.touched]).toEqual([true, true]);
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

  it('shows the drawn length instead of the snake size, and keeps the size saved there (spec: Size next to a drawn snake)', async () => {
    const params = new MapParameters();
    params.loadConfiguration({ walls: Array.from({ length: 10 }, () => new Array(10).fill(0)), snake: { size: 6 } });
    fixture.componentRef.setInput('mapParameters', params);
    await settle();

    // draw a snake with the board's snake tool
    const toolDropdown = fixture.debugElement.queryAll(By.directive(DropDownButtonComponent))
      .map(d => d.componentInstance as DropDownButtonComponent)
      .find(d => d.key().endsWith('_walls_element'));
    toolDropdown!.eventSelectButton.emit(eSelectButton.Snake);
    await settle();
    const cell = (i: number, j: number) => el.querySelectorAll('app-walls tbody tr')[i].querySelectorAll('td')[j];
    for (const [i, j] of [[2, 2], [2, 5]]) {
      cell(i, j).dispatchEvent(new MouseEvent('mouseenter'));
      cell(i, j).dispatchEvent(new MouseEvent('click'));
      await settle();
    }
    expect(el.querySelector('[data-key="snake_size"] .drawn-snake-length')?.textContent).toBe('4');
    expect(el.querySelector('#define_snake_size_map_general')).toBeNull();

    component.saveChanges();
    const drawn = asRecord(params.getSnakeParams()?.['snake']);
    expect(drawn['head']).toBeDefined();
    expect(drawn['tail']).toBeDefined();
    expect(drawn['size']).toBe(6);
  });

  it("shows the map's strategies on an item without its own (spec: Item inheriting the map's list)", async () => {
    const params = new MapParameters();
    params.loadConfiguration({
      walls: Array.from({ length: 10 }, () => new Array(10).fill(0)),
      default_strategy_item_fail: [{ retry: 2 }, { another: true }],
      fruit_list: [{ x: 1, y: 1 }]
    });
    fixture.componentRef.setInput('mapParameters', params);
    await settle();

    // selecting the row only selects it: the settings open from its Edit button
    el.querySelector<HTMLElement>('app-fruit-list-element li')!.click();
    await settle();
    expect(el.querySelector('app-fruit-list-detail')).toBeNull();
    el.querySelector<HTMLElement>('app-fruit-list-element [id$="_edit"]')!.click();
    await settle();
    const inherited = () => Array.from(el.querySelectorAll('app-fruit-list-detail .inherited-strategy')).map(li => li.textContent);
    expect(inherited()).toEqual(['Search: original place, retry 2', 'Discard and place the next one']);
    expect(el.querySelector('app-fruit-list-detail')!.textContent).toContain("None set: this map section's list applies.");

    // the map's list as being edited, before it is saved
    el.querySelector<HTMLElement>('[id="map_general_fail_0_remove"]')!.click();
    await settle();
    expect(inherited()).toEqual(['Discard and place the next one']);
  });

  it('builds an item condition in the UI and saves it with the map (spec: Key and not hurt)', async () => {
    const params = new MapParameters();
    params.loadConfiguration({
      walls: Array.from({ length: 10 }, () => new Array(10).fill(0)),
      fruit_list: [{ x: 1, y: 1, score: 2 }]
    });
    fixture.componentRef.setInput('mapParameters', params);
    await settle();
    el.querySelector<HTMLElement>('app-fruit-list-element [id$="_edit"]')!.click();
    await settle();

    const prefix = el.querySelector<HTMLElement>('[id$="_addCondition"]')!.id.replace('_addCondition', '_condition');
    const change = async (suffix: string, value: string) => {
      const control = el.querySelector<HTMLInputElement | HTMLSelectElement>(`[id="${prefix}${suffix}"]`)!;
      control.value = value;
      control.dispatchEvent(new Event('change'));
      await settle();
    };
    const click = async (id: string) => {
      el.querySelector<HTMLElement>(`[id="${id}"]`)!.click();
      await settle();
    };
    await click(prefix.replace('_condition', '_addCondition'));
    await change('_type', 'and');
    await click(prefix + '_add');
    await click(prefix + '_add');
    await change('_0_type', 'verify_range');
    await change('_0_v0_scope', 'map');
    await change('_0_v0_name', 'keys');
    await change('_0_min', '3');
    await change('_1_type', 'is_not_true');
    await change('_1_0_scope', 'life');
    await change('_1_0_name', 'hurt');
    component.saveChanges();

    expect(params.getSnakeParams()?.['fruit_list']).toEqual([{
      x: 1, y: 1, score: 2,
      conditions: { and: [{ verify_range: { value: { map_condition_name: 'keys' }, min: 3 } }, { is_not_true: { life_condition_name: 'hurt' } }] }
    }]);

    // an incomplete edit keeps the last valid condition
    await change('_0_min', '');
    component.saveChanges();
    const [item] = params.getSnakeParams()?.['fruit_list'] as unknown[];
    expect(asRecord(item)['conditions']).toEqual({ and: [{ verify_range: { value: { map_condition_name: 'keys' }, min: 3 } }, { is_not_true: { life_condition_name: 'hurt' } }] });
  });

  it("keeps the item's place and position when its score changes (spec: Changing score on a placed fruit)", async () => {
    const list = [{ x: 1, y: 1 }, { x: { from: 2, to: 6 } }, { x: 5, y: 3, graphic: { sprite: 'apple' } }, {}];
    const params = new MapParameters();
    params.loadConfiguration({ walls: Array.from({ length: 10 }, () => new Array(10).fill(0)), fruit_list: list });
    fixture.componentRef.setInput('mapParameters', params);
    await settle();

    el.querySelectorAll<HTMLElement>('app-fruit-list-element [id$="_edit"]')[2].click();
    await settle();
    const scoreMode = el.querySelector<HTMLSelectElement>('[id$="_add_score_mode"]')!;
    scoreMode.value = 'number';
    scoreMode.dispatchEvent(new Event('change'));
    await settle();
    const score = el.querySelector<HTMLInputElement>('[id$="_add_score"]')!;
    score.value = '40';
    score.dispatchEvent(new Event('change'));
    await settle();
    component.saveChanges();

    expect(params.getSnakeParams()?.['fruit_list']).toEqual([list[0], list[1], { ...list[2], on_eat: { add_score: 40 } }, list[3]]);

    // Done closes the dialog
    el.querySelector<HTMLElement>('#fruitEdit_done')!.click();
    await vi.waitFor(async () => {
      await settle();
      expect(el.querySelector('app-fruit-list-detail')).toBeNull();
    });
  });

  it('shows what applies while a section has no strategies: its fallbacks, else the game default', async () => {
    const general = new MapParameters();
    general.loadConfiguration({ default_strategy_item_fail: { ignore: true } });
    const desktop = new MapParameters();
    desktop.loadConfiguration({ game_speed: 5 });
    fixture.componentRef.setInput('mapParameters', desktop);
    fixture.componentRef.setInput('fallbacks', [{ source: "the map's general section", section: general }]);
    await settle();
    const sectionList = () => el.querySelector('app-section-parameters .fail-strategies')!;

    expect(sectionList().textContent).toContain("None set: the map's general section applies.");
    expect(Array.from(sectionList().querySelectorAll('.inherited-strategy')).map(li => li.textContent)).toEqual(['Discard']);

    fixture.componentRef.setInput('fallbacks', []);
    await settle();
    expect(sectionList().querySelectorAll('.inherited-strategy').length).toBe(3);
    expect(sectionList().textContent).toContain("None set: the game's default applies.");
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
