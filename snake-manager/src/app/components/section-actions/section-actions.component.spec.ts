import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { SectionActionsComponent } from './section-actions.component';

describe('SectionActionsComponent', () => {
  let resized: () => void;

  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { resized = callback; }
      observe() { /* told by the spec */ }
      disconnect() { /* nothing */ }
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('publishes its height on the element around it while it is there (spec: Temporary menus above the action bar)', () => {
    const fixture = TestBed.createComponent(SectionActionsComponent);
    for (const [name, value] of [['changed', false], ['valid', true], ['saving', false]] as const) {
      fixture.componentRef.setInput(name, value);
    }
    const host: HTMLElement = fixture.nativeElement;
    const around = host.parentElement!;
    let height = 48;
    Object.defineProperty(host, 'offsetHeight', { get: () => height });
    const published = () => around.style.getPropertyValue('--section-actions-height');

    resized();
    expect(published()).toBe('48px');
    height = 96;
    resized();
    expect(published()).toBe('96px');

    fixture.destroy();
    expect(published()).toBe('');
  });
});
