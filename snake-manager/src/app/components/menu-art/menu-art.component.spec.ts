import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MENU_PICTURES, MenuArtComponent } from './menu-art.component';

/** What these specs use of Node's `fs`: the project has no Node types. The specs run in the project's folder. */
interface FileSystem {
  readdirSync(folder: string): string[];
  statSync(file: string): { size: number };
}
const FOLDER = 'src/assets/menus/';
const nodeModule = 'node:fs';

describe('MenuArtComponent', () => {
  let fixture: ComponentFixture<MenuArtComponent>;

  beforeEach(() => {
    fixture = TestBed.createComponent(MenuArtComponent);
  });

  it('draws a picture as decoration, with its size and loaded only when it is near the view', () => {
    fixture.componentRef.setInput('name', 'events');
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    const image = element.querySelector('img')!;

    expect(element.getAttribute('aria-hidden')).toBe('true');
    expect(image.getAttribute('alt')).toBe('');
    expect(image.getAttribute('src')).toBe('assets/menus/events.webp');
    expect(image.getAttribute('width')).toBe('256');
    expect(image.getAttribute('height')).toBe('244');
    expect(image.getAttribute('loading')).toBe('lazy');
  });

  it('leaves its place empty when the picture cannot be loaded (spec: Picture missing)', () => {
    fixture.componentRef.setInput('name', 'events');
    fixture.detectChanges();
    const image: HTMLImageElement = fixture.nativeElement.querySelector('img');
    expect(image.hidden).toBe(false);

    image.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(image.hidden).toBe(true);
  });

  it('draws an icon for a menu without a picture', () => {
    fixture.componentRef.setInput('icon', 'fa-code');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.querySelector('.fas.fa-code')).not.toBeNull();
  });

  it('has a light file for every picture, and no other file (spec: Light pictures)', async () => {
    const files: FileSystem = await import(/* @vite-ignore */ nodeModule);

    expect(files.readdirSync(FOLDER).sort()).toEqual(Object.keys(MENU_PICTURES).map(name => `${name}.webp`).sort());
    for (const name of Object.keys(MENU_PICTURES)) {
      expect(files.statSync(`${FOLDER}${name}.webp`).size, name).toBeLessThanOrEqual((name === 'board' ? 100 : 40) * 1024);
    }
  });
});
