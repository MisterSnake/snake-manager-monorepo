import { TestBed } from '@angular/core/testing';
import { BrandLogoComponent } from './brand-logo.component';

describe('BrandLogoComponent', () => {
  function render(size: 'nav' | 'hero') {
    const fixture = TestBed.createComponent(BrandLogoComponent);
    fixture.componentRef.setInput('size', size);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('img');
  }

  it('shows the large artwork with the site name as alt text', () => {
    const img = render('hero');
    expect(img?.getAttribute('src')).toBe('assets/title.webp');
    expect(img?.getAttribute('alt')).toBe('Snake vs. Blight');
  });

  it('shows the small artwork in the nav bar', () => {
    const img = render('nav');
    expect(img?.getAttribute('src')).toBe('assets/title-small.webp');
    expect(img?.getAttribute('alt')).toBe('Snake vs. Blight');
  });
});
