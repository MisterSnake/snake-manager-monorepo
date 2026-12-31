import { TestBed } from '@angular/core/testing';
import { PreviewImagesService } from '../../services/preview-images.service';
import { AdventureImagesComponent } from './adventure-images.component';

describe('AdventureImagesComponent (spec: Images of an adventure at their size)', () => {
  const images = { load: vi.fn<(id: string, version: string) => Promise<string>>() };

  async function open(...versions: string[]) {
    TestBed.configureTestingModule({ providers: [{ provide: PreviewImagesService, useValue: images }] });
    const fixture = TestBed.createComponent(AdventureImagesComponent);
    fixture.componentRef.setInput('adventureId', 'a');
    fixture.componentRef.setInput('name', 'Cave');
    fixture.componentRef.setInput('versions', versions);
    const element = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      fixture.detectChanges();
      await new Promise(resolve => setTimeout(resolve)); // the images are read
      fixture.detectChanges();
    };
    await settle();
    return {
      element,
      src: () => element.querySelector('.image')?.getAttribute('src'),
      position: () => element.querySelector('.position')?.textContent,
      click: (selector: string) => { element.querySelector<HTMLElement>(selector)!.click(); return settle(); },
      press: (key: string) => { element.querySelector('.arrow')!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); return settle(); }
    };
  }

  beforeEach(() => images.load.mockReset().mockImplementation((id, version) => Promise.resolve(`data:${id}/${version}`)));

  it('starts with the cover, asks for all of them, and goes through them (spec: Opening an adventure)', async () => {
    const view = await open('v1', 'v2', 'v3');
    expect(images.load.mock.calls).toEqual([['a', 'v1'], ['a', 'v2'], ['a', 'v3']]);
    expect([view.src(), view.position()]).toEqual(['data:a/v1', '1 of 3']);
    await view.click('.arrow--next');
    expect([view.src(), view.position()]).toEqual(['data:a/v2', '2 of 3']);
    await view.click('.choice:nth-child(3)');
    expect(view.src()).toBe('data:a/v3');
    await view.click('.arrow--next');
    expect(view.src()).toBe('data:a/v1');
    await view.click('.arrow--previous');
    expect(view.position()).toBe('3 of 3');
  });

  it('moves with the arrow keys', async () => {
    const view = await open('v1', 'v2');
    await view.press('ArrowRight');
    expect(view.position()).toBe('2 of 2');
    await view.press('ArrowLeft');
    expect(view.position()).toBe('1 of 2');
  });

  it('has no controls with one image', async () => {
    const { element } = await open('v1');
    expect([element.querySelector('.image') !== null, element.querySelector('button')]).toEqual([true, null]);
  });

  it('says which one cannot be loaded and shows the others (spec: One that cannot be loaded)', async () => {
    images.load.mockImplementation((_, version) => version === 'v1' ? Promise.reject(new Error('no')) : Promise.resolve(version));
    const view = await open('v1', 'v2');
    expect(view.element.querySelector('.message')?.textContent).toBe('The image could not be loaded.');
    await view.click('.arrow--next');
    expect(view.src()).toBe('v2');
  });
});
