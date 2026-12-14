import { TestBed } from '@angular/core/testing';
import { MinDirective } from './min.directive';

describe('MinDirective', () => {
  it('should create an instance', () => {
    // Signal inputs need an injection context.
    const directive = TestBed.runInInjectionContext(() => new MinDirective());
    expect(directive).toBeTruthy();
  });
});
