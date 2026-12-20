import { FruitData } from '../../models/FruitData';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FruitListElementComponent } from './fruit-list-element.component';
import { UserTemplateService } from '../../services/user-template.service';

describe('FruitListElementComponent', () => {
  let component: FruitListElementComponent;
  let fixture: ComponentFixture<FruitListElementComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FruitListElementComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FruitListElementComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('fruit', new FruitData());
    fixture.componentRef.setInput('isSelected', false);
    fixture.componentRef.setInput('enableSort', false);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows one badge per template, in the order they are applied', () => {
    const fruit = new FruitData();
    fruit.loadConfiguration({ t_complement: [{ template: 'golden' }, { template: 'heavy' }] });
    fixture.componentRef.setInput('fruit', fruit);
    fixture.detectChanges();

    const badges = Array.from(fixture.nativeElement.querySelectorAll('.archetype-badge') as NodeListOf<HTMLElement>).map(b => b.textContent?.trim());
    expect(badges).toEqual(['golden', '+ heavy']);
  });

  it('shows the name of a user template, not its id', () => {
    const fruit = new FruitData();
    fruit.loadConfiguration({ user_template: '6b2741080ce329240e8821b1' });
    fixture.componentRef.setInput('fruit', fruit);
    fixture.detectChanges();
    const library = TestBed.inject(UserTemplateService);
    library.templates.set([{
      _id: '6b2741080ce329240e8821b1', name: 'Golden fruit', description: '', enabled: true, template_type: 'fruit_item',
      template: {}, creation_date: '', modification_date: ''
    }]);
    library.loaded.set(true);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('.archetype-badge')?.textContent?.trim()).toBe('Golden fruit');
  });
});
