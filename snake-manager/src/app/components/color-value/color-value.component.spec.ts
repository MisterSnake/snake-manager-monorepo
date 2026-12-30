import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { noGraphics, stubGraphics } from '../../../testing/graphics';
import { testImports, testProviders } from '../../../testing/test-setup';
import { EngineLoaderService } from '../../engine/engine-loader.service';
import { ColorSource } from '../../models/colorFormula';
import { ColorValueComponent } from './color-value.component';

const MAP = '{{map_base_color}}';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ColorValueComponent],
  template: `<app-color-value [value]="value()" [sources]="sources()" [variables]="{ map_base_color: { red: 0, green: 200, blue: 0 } }" key="c" label="Main"
    (valueChange)="sent.push($event); value.set($event)"></app-color-value>`
})
class HostComponent {
  readonly value = signal<unknown>({ red: 200, green: 0, blue: 0 });
  readonly sources = signal<readonly ColorSource[]>(['map', 'background']);
  readonly sent: unknown[] = [];
}

describe('ColorValueComponent (spec: color-formulas)', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let element: HTMLElement;

  async function render(value: unknown, { loader = stubGraphics().loader as object, sources = ['map', 'background'] as ColorSource[] } = {}) {
    TestBed.configureTestingModule({ imports: [...testImports], providers: [...testProviders, { provide: EngineLoaderService, useValue: loader }] });
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    host.value.set(value);
    host.sources.set(sources);
    element = fixture.nativeElement;
    document.body.appendChild(element);
    await settle();
  }
  async function settle() {
    for (let i = 0; i < 2; i++) {
      fixture.detectChanges();
      await new Promise(resolve => setTimeout(resolve));
    }
    fixture.detectChanges();
  }
  const find = <T extends HTMLElement = HTMLButtonElement>(selector: string): T => {
    const found = element.querySelector<T>(selector);
    if (found === null) {
      throw new Error(`no ${selector}`);
    }
    return found;
  };
  async function click(selector: string) {
    find(selector).click();
    await settle();
  }
  async function change(selector: string, value: string, event = 'change') {
    find<HTMLInputElement>(selector).value = value;
    find(selector).dispatchEvent(new Event(event));
    await settle();
  }
  async function add(step: string) {
    await click('#c_step_add');
    await click(`[data-step="${step}"]`);
  }
  const result = () => element.querySelector('.result-swatch')?.getAttribute('data-color') ?? null;

  afterEach(() => element.remove());

  it('is a picker until something else is chosen (Plain colour)', async () => {
    await render({ red: 200, green: 0, blue: 0 });
    expect(find<HTMLInputElement>('#c').value).toBe('#c80000');
    expect(element.querySelector('.step, .result-swatch')).toBeNull();
    await change('#c', '#0000ff', 'input');
    expect(host.value()).toEqual({ red: 0, green: 0, blue: 255 });
  });

  it("starts from the map's colour and changes it in order (Two steps, Another order)", async () => {
    await render({ red: 200, green: 0, blue: 0 });
    await change('#c_source', 'map');
    expect(host.value()).toBe(MAP);
    await add('darken');
    await add('rotate_hue');
    expect(host.value()).toEqual({ rotate_hue: { color: { darken: { color: MAP, quantity: 20 } }, degrees: 30 } });
    await click('#c_step_1_up');
    expect(host.value()).toEqual({ darken: { color: { rotate_hue: { color: MAP, degrees: 30 } }, quantity: 20 } });
    await click('#c_step_0_remove');
    await click('#c_step_0_remove');
    expect(host.value()).toBe(MAP);
    // back to a fixed one: the colour that was seen
    await change('#c_source', 'fixed');
    expect(host.value()).toEqual({ red: 0, green: 200, blue: 0 });
  });

  it('offers every step with its explanation (Steps offered, Mixture with the background)', async () => {
    await render(MAP);
    await click('#c_step_add');
    const offered = Array.from(element.querySelectorAll('.offered-step'), step => Array.from(step.children, part => part.textContent));
    expect(offered.map(([label]) => label)).toEqual(['Lighten', 'Darken', 'Lighten with a colour', 'Mix with another colour', 'Turn the hue', 'Change the saturation', 'Make more vivid',
      'Add to red, green and blue', 'Multiply by a colour']);
    expect(offered.every(([, about]) => (about ?? '').length > 10)).toBe(true);
    await click('[data-step="bring_closer"]');
    await change('#c_step_0_color_source', 'background');
    await change('#c_step_0_number', '30');
    expect(host.value()).toEqual({ bring_closer: { color1: MAP, color2: '{{map_background_base_color}}', percentage: 30 } });
    await add('screen_colors');
    await change('#c_step_1_color', '#00a03c', 'input');
    expect(host.value()).toMatchObject({ screen_colors: { color1: { bring_closer: {} }, color2: { red: 0, green: 160, blue: 60 }, percentage: 50 } });
    await click('#c_step_1_remove');
    await add('multiply_colors');
    expect(element.querySelector('#c_step_1_number')).toBeNull();
    await change('#c_step_1_color', '#ff0000', 'input');
    expect(host.value()).toMatchObject({ multiply_colors: { color2: { red: 255, green: 0, blue: 0 } } });
  });

  it('keeps an amount in its limits, and sends only complete calculations (Out of range, Darker each level)', async () => {
    await render({ darken: { color: MAP } });
    // what the game takes when it is not written
    expect(find<HTMLInputElement>('#c_step_0_number').value).toBe('10');
    await change('#c_step_0_number', '150');
    expect(host.value()).toEqual({ darken: { color: MAP, quantity: 100 } });
    expect(find<HTMLInputElement>('#c_step_0_number').value).toBe('100');
    await change('#c_step_0_number', '');
    expect(find<HTMLInputElement>('#c_step_0_number').value).toBe('100');
    expect(host.sent).toHaveLength(1);
    await change('#c_step_0_slider', '10', 'input');

    await change('#c_step_0_amount_kind', 'multiply');
    const before = host.value();
    await change('#c_step_0_amount_t0_type', 'engine');
    expect(host.value()).toEqual(before);
    await change('#c_step_0_amount_t0_engine', 'map_current_level');
    await change('#c_step_0_amount_t1_number', '10');
    expect(host.value()).toEqual({ darken: { color: MAP, quantity: { multiply: ['{{map_current_level}}', 10] } } });
    await change('#c_step_0_amount_kind', 'number');
    expect(host.value()).toEqual({ darken: { color: MAP, quantity: 20 } });
  });

  it('offers the colour of each wall only for walls (Wall, Item)', async () => {
    const offered = () => Array.from(find<HTMLSelectElement>('#c_source').options, option => option.value);
    await render(MAP);
    expect(offered()).toEqual(['fixed', 'map', 'background']);
    host.sources.set(['map', 'background', 'cell']);
    await settle();
    expect(offered()).toEqual(['fixed', 'map', 'background', 'cell']);
    await change('#c_source', 'cell');
    expect(find('.each-wall').textContent).toContain('Each wall gets its own shade');
    // saved where it has no value: kept, and said
    host.sources.set(['map', 'background']);
    await settle();
    expect(find<HTMLSelectElement>('#c_source').value).toBe('cell');
    expect(find('.only-walls').textContent).toContain('cannot draw');
  });

  it("shows the result in the map's colours (Map's colour)", async () => {
    await render({ darken: { color: MAP, quantity: 50 } });
    expect(result()).toBe('#006400');
    await add('light');
    expect(element.querySelectorAll('.step-result')).toHaveLength(2);
    expect(result()).toBe('#338333');
  });

  it('is edited without a sample with an older engine or none (Older engine)', async () => {
    const { tools } = stubGraphics();
    for (const loader of [{ loadGraphicsTools: () => Promise.resolve({ ...tools, resolverColor: undefined }) }, noGraphics]) {
      await render(MAP, { loader });
      await add('darken');
      expect(host.value()).toEqual({ darken: { color: MAP, quantity: 20 } });
      expect(element.querySelector('.result-swatch, .step-result, .swatch')).toBeNull();
      element.remove();
      TestBed.resetTestingModule();
    }
  });

  it('keeps what it cannot edit, to clear it (Colour that changes over time)', async () => {
    await render({ gradient: [MAP, { red: 1 }] });
    expect(find('.templated-badge').title).toContain('Saved unchanged');
    expect(element.querySelector('input, select')).toBeNull();
    expect(host.sent).toEqual([]);
    await click('.clear-kept');
    expect(host.sent).toEqual([null]);
  });

  it('keeps the place of the keyboard after adding, moving and removing, and names every control', async () => {
    await render(MAP);
    const focused = () => document.activeElement?.id ?? '';
    await click('#c_step_add');
    expect(document.activeElement?.getAttribute('data-step')).toBe('light');
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle();
    expect(focused()).toBe('c_step_add');
    expect(element.querySelector('.offered')).toBeNull();
    await add('darken');
    expect(document.activeElement?.closest('[data-row]')?.getAttribute('data-row')).toBe('0');
    await add('light');
    expect(document.activeElement?.closest('[data-row]')?.getAttribute('data-row')).toBe('1');
    await click('#c_step_1_up');
    // it is the first one now: only "later" is left
    expect(focused()).toBe('c_step_0_down');
    await click('#c_step_0_remove');
    expect(focused()).toBe('c_step_0_remove');
    await click('#c_step_0_remove');
    expect(focused()).toBe('c_step_add');

    await add('bring_closer');
    for (const control of Array.from(element.querySelectorAll<HTMLElement>('input, select, button'))) {
      expect(control.tabIndex).toBeGreaterThanOrEqual(0);
      expect(control.getAttribute('aria-label') ?? control.textContent?.trim()).toBeTruthy();
    }
  });
});
