import { TestBed } from '@angular/core/testing';
import { SbSpritesComponent } from './sb-sprites.component';

describe('SbSpritesComponent', () => {
  it('should create a hidden sprite with every symbol', () => {
    const fixture = TestBed.createComponent(SbSpritesComponent);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    const ids = Array.from(element.querySelectorAll('symbol'), s => s.id);
    expect(ids).toEqual(['sb-apple', 'sb-blob', 'sb-sparkle', 'sb-block']);
  });
});
