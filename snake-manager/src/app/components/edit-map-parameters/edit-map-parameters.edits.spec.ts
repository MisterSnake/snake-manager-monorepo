import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { testImports, testProviders } from '../../../testing/test-setup';
import { EditMapParametersComponent } from './edit-map-parameters.component';
import { MapParameters } from '../../models/mapParameters';
import { BoardGridComponent } from '../walls/board-grid/board-grid.component';
import { FruitListComponent } from '../fruit-list/fruit-list.component';
import { ActionListComponent } from '../action-list/action-list.component';
import { FailStrategyListComponent } from '../fail-strategy-list/fail-strategy-list.component';
import { SectionParametersComponent } from '../section-parameters/section-parameters.component';

/** Every kind of edit marks the section (spec: adventure-editor, What counts as unsaved). */
describe('Edits of a map section', () => {
  let fixture: ComponentFixture<EditMapParametersComponent>;
  let component: EditMapParametersComponent;
  let element: HTMLElement;

  const load = () => {
    const parameters = new MapParameters();
    parameters.loadConfiguration({
      walls: Array.from({ length: 20 }, () => Array.from({ length: 35 }, () => 0)),
      fruit_list: [{ x: 1, y: 1 }],
      define_templates: [{ template_name: 'night', _editor: { kind: 'map_section' }, template_value: {} }]
    });
    return parameters;
  };

  async function settle() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [EditMapParametersComponent, ...testImports], providers: testProviders });
    fixture = TestBed.createComponent(EditMapParametersComponent);
    component = fixture.componentInstance;
    element = fixture.nativeElement;
    for (const [name, value] of [['key', 'map_general'], ['title', 'General'], ['description', ''], ['isGeneral', true], ['mapParameters', load()]] as const) {
      fixture.componentRef.setInput(name, value);
    }
    await settle();
  });

  const child = <T>(type: new (...args: never[]) => T): T => fixture.debugElement.query(By.directive(type as never)).componentInstance as T;
  const click = (selector: string) => element.querySelector<HTMLElement>(selector)!.click();

  const edits: [string, () => void][] = [
    ['a number', () => {
      click('#define_game_speed_map_general');
    }],
    ['a switch', () => click('#defineSimultaneousFruitCheckbox_map_general')],
    ['the board', () => child(BoardGridComponent).cellClick.emit({ i: 3, j: 3 })],
    ['the enemy quantities', () => click('#defineEnemyQuantitiesCheckbox_map_general_q')],
    ['an item', () => {
      const list = child(FruitListComponent);
      list.editFruit(list.fruitList()[0]);
    }],
    ['a strategy', () => child(FailStrategyListComponent).changed.emit()],
    ['an event', () => child(ActionListComponent).changed.emit()],
    ['a graphic', () => child(SectionParametersComponent).graphicsChanged()],
  ];

  it('has none when it is loaded', () => {
    expect(component.mapParameterForm.dirty).toBe(false);
  });

  for (const [kind, edit] of edits) {
    it(`counts an edit of ${kind}`, async () => {
      edit();
      await settle();
      expect(component.mapParameterForm.dirty).toBe(true);
    });
  }

  it('counts an edit inside a map section template', async () => {
    click('#map_general_templatesToggle');
    await settle();
    element.querySelector<HTMLButtonElement>('.section-templates .template-toggle, .section-templates [aria-expanded="false"]')!.click();
    await settle();
    expect(component.mapParameterForm.dirty).toBe(false);
    const nested = fixture.debugElement.queryAll(By.directive(SectionParametersComponent));
    expect(nested.length).toBe(2);

    (nested[1].componentInstance as SectionParametersComponent).setBaseColor({ r: 1, g: 2, b: 3 });
    await settle();

    expect(component.mapParameterForm.dirty).toBe(true);
  });

  it('forgets them when it loads another section', async () => {
    click('#define_game_speed_map_general');
    await settle();

    fixture.componentRef.setInput('mapParameters', load());
    await settle();

    expect(component.mapParameterForm.dirty).toBe(false);
  });
});
