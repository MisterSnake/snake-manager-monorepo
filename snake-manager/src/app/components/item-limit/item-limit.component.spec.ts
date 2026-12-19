import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { Subject } from 'rxjs';
import { testImports, testProviders } from '../../../testing/test-setup';
import { AdventureGlobalParameters } from '../../models/adventureGlobalParameters';
import { MapParameters } from '../../models/mapParameters';
import { SectionParameters } from '../../models/sectionParameters';
import { ItemLimitComponent, ItemLimitHostControls } from './item-limit.component';

describe('ItemLimitComponent', () => {
  let fixture: ComponentFixture<ItemLimitComponent>;
  let el: HTMLElement;
  let events: Subject<boolean>;
  let host: FormGroup<ItemLimitHostControls>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ItemLimitComponent, ...testImports],
      providers: testProviders
    }).compileComponents();
  });

  function create(section: SectionParameters) {
    fixture = TestBed.createComponent(ItemLimitComponent);
    el = fixture.nativeElement;
    events = new Subject<boolean>();
    host = new FormGroup<ItemLimitHostControls>({});
    fixture.componentRef.setInput('key', 'k');
    fixture.componentRef.setInput('section', section);
    fixture.componentRef.setInput('hostGroup', host);
    fixture.componentRef.setInput('events', events.asObservable());
    fixture.detectChanges();
  }

  const input = (id: string) => el.querySelector<HTMLInputElement>('#' + id)!;
  function click(id: string) {
    input(id).click();
    fixture.detectChanges();
  }

  it('saves a maximum of 12 counted by weight (spec: Maximum with weight)', () => {
    const section = new MapParameters();
    create(section);

    click('defineItemLimit_k');
    click('itemLimit_maximum_k');
    const maximum = input('itemLimitMaximum_k');
    maximum.value = '12';
    maximum.dispatchEvent(new Event('input'));
    maximum.dispatchEvent(new Event('blur'));
    click('itemLimitWeight_k');
    events.next(true);

    expect(host.valid).toBe(true);
    expect(section.getSnakeParams()).toEqual({ limit_item_quantity: { max: 12, use_weight: true } });
  });

  it('saves the automatic limit without weight as true (spec: Automatic limit)', () => {
    const section = new AdventureGlobalParameters();
    section.loadConfiguration({ limit_item_quantity: 5 });
    create(section);
    expect(input('itemLimit_maximum_k').checked).toBe(true);

    click('itemLimit_automatic_k');
    events.next(true);

    expect(section.getSnakeParams()).toEqual({ limit_item_quantity: true });
  });

  it('does not offer the weight without a limit, rejects a maximum below 1, and reloads on cancel', () => {
    const section = new MapParameters();
    section.loadConfiguration({ limit_item_quantity: { max: true } });
    create(section);

    click('itemLimit_none_k');
    expect(input('itemLimitWeight_k').disabled).toBe(true);

    click('itemLimit_maximum_k');
    const maximum = input('itemLimitMaximum_k');
    maximum.value = '0';
    maximum.dispatchEvent(new Event('input'));
    maximum.dispatchEvent(new Event('blur'));
    expect(host.valid).toBe(false);

    events.next(false);
    fixture.detectChanges();
    expect(input('itemLimit_automatic_k').checked).toBe(true);
    expect(host.valid).toBe(true);
    events.next(true);
    expect(section.getSnakeParams()).toEqual({ limit_item_quantity: { max: true } });
  });

  it('shows a templated limit read-only', () => {
    const section = new MapParameters();
    section.loadConfiguration({ limit_item_quantity: { template: 'limit' } });
    create(section);

    expect(el.querySelector('.templated-badge')?.textContent).toBe('Set by template "limit"');
    expect(el.querySelector('#defineItemLimit_k')).toBeNull();
  });
});
