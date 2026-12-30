import { FormGroup } from '@angular/forms';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { stubEngine } from '../../../testing/graphics';
import { testImports, testProviders } from '../../../testing/test-setup';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { GlobalAdventure } from '../../models/globalAdventure';
import { SectionParameters } from '../../models/sectionParameters';
import { JsonObject, asRecord } from '../../utils';
import { AdventureContext } from '../../variables/adventure-context';
import { SectionCommand } from './section-context';
import { SectionHostControls, SectionParametersComponent } from './section-parameters.component';

const wall = { template_name: 'Ice', _editor: { kind: 'graphic_wall' }, template_value: { animation: [{ sphere: { size: 11 } }] } };
const walls = Array.from({ length: 15 }, (_, i) => new Array<number>(20).fill(i === 0 ? 1 : 0));
const zones = { appearance: { graphic_defaults: { walls: { regions: [{ x: 0, entity: { template: 'Ice' } }, { y: 2, entity: { template: 'Ice' } }] } } } };

describe('Editing one graphic of a section at a time (spec: graphic-assignment)', () => {
  let fixture: ComponentFixture<SectionParametersComponent>;
  let element: HTMLElement;
  let events: Subject<SectionCommand>;
  let host: FormGroup<SectionHostControls>;
  let sections: SectionParameters[];
  const G = '#k_graphics_';
  const HEAD = `${G}snake_head`;

  async function open(map: JsonObject = {}, ...groups: string[]) {
    TestBed.configureTestingModule({
      imports: [...testImports], providers: [...testProviders, AdventureContext, { provide: EngineLoaderService, useValue: stubEngine().loader }]
    });
    const configuration = { general_configurations: { general: { define_templates: [wall] } }, custom_maps: [{ general: { walls, ...map } }, { general: {} }] };
    TestBed.inject(AdventureContext).update(configuration);
    const adventure = new GlobalAdventure();
    adventure.loadConfiguration(configuration);
    sections = adventure.mapList!.map(each => each.parametersGeneral!);
    fixture = TestBed.createComponent(SectionParametersComponent);
    element = fixture.nativeElement;
    events = new Subject<SectionCommand>();
    host = new FormGroup<SectionHostControls>({});
    const fallbacks = [{ source: "the adventure's general section", section: adventure.generalGlobalConfiguration! }];
    for (const [name, value] of Object.entries({ section: sections[0], scope: 'map', key: 'k', hostGroup: host, events, fallbacks, mapIndex: 0 })) {
      fixture.componentRef.setInput(name, value);
    }
    await settle();
    await click('#k_graphicsToggle');
    for (const group of groups) {
      await click(`${G}${group}Toggle`);
    }
  }
  async function settle() {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await new Promise(resolve => setTimeout(resolve));
    }
    fixture.detectChanges();
  }
  async function click(selector: string) {
    const target = element.querySelector<HTMLElement>(selector);
    if (target === null) {
      throw new Error(`no ${selector}`);
    }
    target.click();
    await settle();
  }
  async function pick(selector: string, value: string) {
    const input = element.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await settle();
  }
  async function command(value: SectionCommand) {
    events.next(value);
    // as the hosts do
    host.reset(host.value);
    await settle();
  }
  const current = () => fixture.componentInstance.graphics().getSnakeParams();
  const saved = () => asRecord(sections[0].getSnakeParams())['appearance'];
  const blue = { graphic_defaults: { snake: { head: { default_graphic: { color: { red: 0, green: 0, blue: 200 } } } } } };
  /** Adjusts the head of the snake and paints it blue. */
  async function paintHead() {
    await click(`${HEAD}_adjust`);
    await click(`${HEAD}_default_color_define`);
    await pick(`${HEAD}_default_color`, '#0000c8');
  }
  /** The controls that cannot be used, among those of the graphics and the zones. */
  const controls = (within = 'app-section-graphics') =>
    Array.from(element.querySelectorAll<HTMLButtonElement | HTMLInputElement>(`${within} :is(.graphic-slot-actions button, .wall-zones button, .wall-zones input)`));
  const others = () => controls().filter(control => !control.id.startsWith(HEAD.slice(1)));

  it('leaves unsaved changes after Ok (Ok)', async () => {
    await open({}, 'elements');
    await paintHead();
    await click(`${HEAD}_ok`);
    expect(current()).toEqual(blue);
    expect(host.dirty).toBe(true);
  });

  it('leaves the section as it was after Cancel (Section without other changes)', async () => {
    await open({}, 'elements');
    await paintHead();
    expect(host.dirty).toBe(true);
    await click(`${HEAD}_cancel`);
    expect(current()).toBeNull();
    expect(host.dirty).toBe(false);
  });

  it('keeps the section unsaved after Cancel when something else was edited, before or meanwhile', async () => {
    await open({ base_color: { red: 1, green: 2, blue: 3 } }, 'elements', 'styles');
    await paintHead();
    await pick('#base_color_k', '#00ff00');
    await click(`${HEAD}_cancel`);
    expect(host.dirty).toBe(true);

    await command('cancel');
    expect(host.dirty).toBe(false);
    await click(`${G}snake_body_choose`);
    await click('[data-option="default"]');
    await paintHead();
    await click(`${HEAD}_cancel`);
    expect(host.dirty).toBe(true);
    expect(current()).toEqual({ graphic_defaults: { snake: { body: { default_graphic: {} } } } });
  });

  it('puts back only the settings of all the walls (Cancel in all the walls)', async () => {
    const color = { red: 1, green: 2, blue: 3 };
    await open({ base_color: color, appearance: { graphic_styles: { walls: { color } } } }, 'walls', 'styles');
    await click(`${G}walls_entity_adjust`);
    await pick(`${G}styles_walls_color`, '#c80000');
    await pick('#base_color_k', '#00ff00');
    expect(current()).toEqual({ graphic_styles: { walls: { color: { red: 200, green: 0, blue: 0 } } } });
    await click(`${G}walls_entity_cancel`);
    expect(current()).toEqual({ graphic_styles: { walls: { color } } });
    expect(fixture.componentInstance.baseColor()).toEqual({ red: 0, green: 255, blue: 0 });
    expect(host.dirty).toBe(true);
    await command('cancel');
    await click(`${G}walls_entity_adjust`);
    await pick(`${G}styles_walls_color`, '#c80000');
    await click(`${G}walls_entity_cancel`);
    expect(host.dirty).toBe(false);
  });

  it('disables the other graphics and the zones, and says why (Another element)', async () => {
    await open(zones, 'elements', 'walls', 'effects');
    const free = others().filter(control => !control.disabled).length;
    for (const [start, end] of [['adjust', 'ok'], ['choose', 'cancel']]) {
      await click(`${HEAD}_${start}`);
      expect(others().length).toBeGreaterThan(30);
      expect(others().filter(control => !control.disabled).map(control => control.id)).toEqual([]);
      expect(controls().filter(control => control.id.startsWith(HEAD.slice(1))).some(control => control.disabled)).toBe(false);
      const reason = 'Finish editing Snake head first';
      const body = element.querySelector(`${G}snake_body_choose`)!;
      expect(body.parentElement!.title).toBe(reason);
      expect(element.querySelector(`#${body.getAttribute('aria-describedby')!}`)!.textContent).toBe(reason);
      const add = element.querySelector(`${G}zone_add`)!;
      expect(element.querySelector(`#${add.getAttribute('aria-describedby')!}`)!.textContent).toBe(reason);
      await click(`${HEAD}_${end}`);
      expect(others().filter(control => !control.disabled)).toHaveLength(free);
    }
  });

  it('disables "Clear" of a graphic kept read-only', async () => {
    await open({ appearance: { graphic_defaults: { item: { entity: 'golden' } } } }, 'elements');
    const clear = () => element.querySelector<HTMLButtonElement>('.clear-kept')!;
    expect(clear().disabled).toBe(false);
    await click(`${HEAD}_choose`);
    expect(clear().disabled).toBe(true);
  });

  it('changes no zone while the graphic of one is edited, and stops marking', async () => {
    await open(zones, 'walls');
    await click(`${G}zone_0_mark`);
    expect(fixture.componentInstance.zoneMarking()).not.toBeNull();
    await click(`${G}zone_1_entity_choose`);
    expect(fixture.componentInstance.zoneMarking()).toBeNull();
    const before = current();
    for (const id of ['0_mark', '0_down', '1_up', '0_remove', 'add', '0_x_all', '0_x_from', '0_x_to']) {
      const control = element.querySelector<HTMLInputElement>(`${G}zone_${id}`)!;
      expect(control.disabled, id).toBe(true);
      control.click();
    }
    await settle();
    expect(current()).toEqual(before);
    expect(element.querySelector(`${G}zone_add`)!.parentElement!.title).toBe('Finish editing Walls of zone 2 first');
  });

  it('cannot copy the inherited zones meanwhile', async () => {
    await open({}, 'walls');
    const general = fixture.componentInstance.fallbacks()[0].section;
    general.graphics = new (general.graphics.constructor as new (appearance: JsonObject) => typeof general.graphics)(zones.appearance);
    fixture.componentRef.setInput('fallbacks', [{ source: 'the general section', section: general }]);
    TestBed.inject(AdventureContext).update({ general_configurations: { general: { define_templates: [wall], ...zones } }, custom_maps: [{ general: { walls } }, {}] });
    await settle();
    await click(`${G}walls_entity_choose`);
    expect(element.querySelector<HTMLButtonElement>(`${G}zone_customize`)!.disabled).toBe(true);
  });

  it.each([['its group', `${G}elementsToggle`], ['the menu', '#k_graphicsToggle']])('keeps the changes when %s is folded (Folding the group)', async (_what, toggle) => {
    await open({}, 'elements', 'walls');
    await paintHead();
    await click(toggle);
    expect(current()).toEqual(blue);
    expect(host.dirty).toBe(true);
    if (toggle === '#k_graphicsToggle') {
      await click(toggle);
      await click(`${G}wallsToggle`);
    }
    expect(element.querySelector<HTMLButtonElement>(`${G}walls_entity_choose`)!.disabled).toBe(false);
    // an adjustment made later is undone apart
    await click(`${G}walls_entity_adjust`);
    await click(`${G}styles_walls_size_define`);
    await click(`${G}walls_entity_cancel`);
    expect(current()).toEqual(blue);
    expect(host.dirty).toBe(true);
  });

  it('keeps the changes when the section is saved, and closes them (Saving with the settings open)', async () => {
    await open({}, 'elements');
    await paintHead();
    await command('save');
    expect(saved()).toEqual(blue);
    expect(host.dirty).toBe(false);
    expect(element.querySelector(`${HEAD}_ok`)).toBeNull();
    expect(element.querySelector<HTMLButtonElement>(`${G}snake_body_choose`)!.disabled).toBe(false);
  });

  it('drops the changes when the section is cancelled', async () => {
    await open({}, 'elements');
    await paintHead();
    await command('cancel');
    expect(current()).toBeNull();
    expect(host.dirty).toBe(false);
    expect(element.querySelector(`${HEAD}_ok`)).toBeNull();
    expect(element.querySelector<HTMLButtonElement>(`${G}snake_body_choose`)!.disabled).toBe(false);
    await click('#k_graphicsToggle');
    expect(host.dirty).toBe(false);
  });

  it('drops the changes when another map is shown', async () => {
    await open({}, 'elements');
    await paintHead();
    fixture.componentRef.setInput('section', sections[1]);
    await settle();
    expect(current()).toBeNull();
    expect(host.dirty).toBe(false);
    expect(element.querySelector<HTMLButtonElement>(`${G}snake_body_choose`)!.disabled).toBe(false);
    expect(saved()).toBeUndefined();
  });

  it('saves nothing of what only marks the section as edited', async () => {
    await open();
    await command('save');
    const before = sections[0].getSnakeParams();
    fixture.componentInstance.markEdited();
    fixture.componentInstance.form.controls.graphicAdjustment.markAsDirty();
    await command('save');
    expect(sections[0].getSnakeParams()).toEqual(before);
  });
});
