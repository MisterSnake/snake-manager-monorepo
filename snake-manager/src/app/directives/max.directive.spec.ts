import { TestBed } from '@angular/core/testing';
import { MaxDirective } from './max.directive';

describe('MaxDirective', () => {
  it('should create an instance', () => {
    // Signal inputs need an injection context.
    const directive = TestBed.runInInjectionContext(() => new MaxDirective());
    expect(directive).toBeTruthy();
  });
});
