import { TestBed } from '@angular/core/testing';
import { testImports, testProviders } from '../../../testing/test-setup';
import { TemplatedBadgeComponent } from './templated-badge.component';

describe('TemplatedBadgeComponent with the operations of engine 1.6.0', () => {
  function badge(value: unknown): string {
    const fixture = TestBed.createComponent(TemplatedBadgeComponent);
    fixture.componentRef.setInput('value', value);
    fixture.detectChanges();
    return fixture.nativeElement.textContent.trim();
  }

  beforeEach(() => TestBed.configureTestingModule({ imports: [TemplatedBadgeComponent, ...testImports], providers: testProviders }));

  it('says "Saved unchanged" for an operation with a shape the game does not accept', () => {
    expect(badge({ clamp: { value: 1, min: 0 } })).toBe('Saved unchanged');
    expect(badge({ lowest: [3] })).toBe('Saved unchanged');
  });

  it('describes a calculation the field cannot edit', () => {
    expect(badge({ clamp: { value: '{{map_current_level}}', min: 3, max: 12 } })).toBe('Set by a calculation: map_current_level, between 3 and 12');
  });
});
