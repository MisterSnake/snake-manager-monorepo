import { Adventure } from '../../models/adventure';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AdventureListElementComponent } from './adventure-list-element.component';

describe('AdventureListElementComponent', () => {
  let component: AdventureListElementComponent;
  let fixture: ComponentFixture<AdventureListElementComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdventureListElementComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(AdventureListElementComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('adventure', new Adventure(1, 'Test adventure', null));
    fixture.componentRef.setInput('isDeleting', false);
    fixture.componentRef.setInput('isCreating', false);
    fixture.componentRef.setInput('isSelected', false);
    fixture.componentRef.setInput('saved', true);
    fixture.componentRef.setInput('published', false);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  const badge = () => fixture.nativeElement.querySelector('.badge')?.textContent.trim();
  const playButton = () => fixture.nativeElement.querySelector('.play-button') as HTMLButtonElement | null;

  it('shows whether the adventure is published', () => {
    expect(badge()).toBe('Draft');

    fixture.componentRef.setInput('published', true);
    fixture.detectChanges();

    expect(badge()).toBe('Published');
  });

  it('asks to play the adventure', () => {
    const played = vi.fn();
    component.playAdventureEvent.subscribe(played);

    playButton()!.click();

    expect(played).toHaveBeenCalledOnce();
  });

  it.each(['isCreating', 'isDeleting'])('offers no Play button while %s', flag => {
    fixture.componentRef.setInput(flag, true);
    fixture.detectChanges();

    expect(playButton()).toBeNull();
  });

  it('offers no Play button before the adventure is saved', () => {
    fixture.componentRef.setInput('saved', false);
    fixture.detectChanges();

    expect(playButton()).toBeNull();
    expect(badge()).toBeUndefined();
  });
});
