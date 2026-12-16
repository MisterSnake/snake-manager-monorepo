import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';

import { ValidatorsService } from './validators-service';

describe('ValidatorsService', () => {
  let service: ValidatorsService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ValidatorsService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // Review item 15
  describe('isInteger', () => {
    // passed around unbound, as getReactiveFormValidators does
    const check = (value: unknown) => {
      const isInteger = service.isInteger;
      return isInteger(new FormControl(value));
    };

    it.each([null, undefined, ''])('leaves an empty value (%j) to Validators.required', (value) => {
      expect(check(value)).toBeNull();
    });

    it.each([0, 3, -4, 100, '7', '-12', '+5'])('accepts the integer %j', (value) => {
      expect(check(value)).toBeNull();
    });

    it.each([2.5, '2.5', '3 ', ' 3', ' ', '1e', '1e3', 'abc', '0x10', NaN, Infinity, -Infinity, true, {}, []])(
      'rejects %j', (value) => {
        expect(check(value)).toEqual({ notInteger: true });
      });
  });
});
