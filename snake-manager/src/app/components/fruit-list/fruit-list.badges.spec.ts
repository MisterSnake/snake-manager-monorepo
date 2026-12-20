import { TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { testImports, testProviders } from '../../../testing/test-setup';
import { FruitData } from '../../models/FruitData';
import { SectionContext } from '../section-parameters/section-context';
import { FruitListComponent } from './fruit-list.component';

describe('FruitListComponent row badges', () => {
  it('follow the item as soon as its templates or copies are edited in its dialog', () => {
    TestBed.configureTestingModule({ imports: [FruitListComponent, ...testImports], providers: [...testProviders, SectionContext] });
    TestBed.inject(SectionContext).templateOptions.set([{ name: 'golden', kind: 'fruit_item', parameters: [], perDevice: false }]);
    const fruit = new FruitData(1, 1);
    const fixture = TestBed.createComponent(FruitListComponent);
    fixture.componentRef.setInput('fruitList', [fruit]);
    fixture.componentRef.setInput('inputGroup', new FormGroup({}));
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const change = (selector: string, value: string) => {
      const control = element.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
      control.value = value;
      control.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };

    element.querySelector<HTMLButtonElement>(`#item_${fruit.id}_edit`)!.click();
    fixture.detectChanges();
    change(`#item_${fruit.id}_baseNew`, 'golden');
    change(`#item_${fruit.id}_repeat`, '3');

    expect(Array.from(element.querySelectorAll('li .badge'), b => b.textContent?.trim())).toEqual(['golden', '×3']);
  });
});
