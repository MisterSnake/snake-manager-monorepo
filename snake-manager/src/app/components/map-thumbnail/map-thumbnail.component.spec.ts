import { TestBed } from '@angular/core/testing';
import { MapThumbnailComponent } from './map-thumbnail.component';

describe('MapThumbnailComponent', () => {
  function render(variant: 'green' | 'purple', pattern: number) {
    const fixture = TestBed.createComponent(MapThumbnailComponent);
    fixture.componentRef.setInput('variant', variant);
    fixture.componentRef.setInput('pattern', pattern);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('sets the green class', () => {
    const element = render('green', 0);
    expect(element.querySelector('.thumb--green')).not.toBeNull();
    expect(element.querySelector('.thumb--purple')).toBeNull();
  });

  it('sets the purple class', () => {
    const element = render('purple', 1);
    expect(element.querySelector('.thumb--purple')).not.toBeNull();
    expect(element.querySelector('.thumb--green')).toBeNull();
  });

  it('cycles through the placeholder pictures, negative indexes included', () => {
    const src = (pattern: number) => render('green', pattern).querySelector('img')?.getAttribute('src');
    expect(src(0)).toBe('assets/placeholder-map1.webp');
    expect(src(3)).toBe('assets/placeholder-map4.webp');
    expect(src(4)).toBe('assets/placeholder-map1.webp');
    expect(src(-1)).toBe('assets/placeholder-map4.webp');
  });
});
