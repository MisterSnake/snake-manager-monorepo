import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { Subject } from 'rxjs';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { AdventureGlobalParameters } from '../../models/adventureGlobalParameters';
import { MapParameters } from '../../models/mapParameters';
import { SectionParameters } from '../../models/sectionParameters';
import { SectionHostControls, SectionParametersComponent, SectionScope } from './section-parameters.component';

describe('SectionParametersComponent', () => {
  let fixture: ComponentFixture<SectionParametersComponent>;
  let el: HTMLElement;
  let events: Subject<boolean>;
  let host: FormGroup<SectionHostControls>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SectionParametersComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    }).compileComponents();
  });

  function create(section: SectionParameters, scope: SectionScope) {
    fixture = TestBed.createComponent(SectionParametersComponent);
    el = fixture.nativeElement;
    events = new Subject<boolean>();
    host = new FormGroup<SectionHostControls>({});
    fixture.componentRef.setInput('section', section);
    fixture.componentRef.setInput('scope', scope);
    fixture.componentRef.setInput('key', 'k');
    fixture.componentRef.setInput('hostGroup', host);
    fixture.componentRef.setInput('events', events.asObservable());
    fixture.detectChanges();
  }

  const numberFields = () => Array.from(el.querySelectorAll<HTMLElement>('.number-field')).map(row => row.dataset['key']);

  it('offers the game-only fields and the dimensions in a global section, and no board', () => {
    create(new AdventureGlobalParameters(), 'global');

    expect(numberFields()).toEqual(['finish_game_when', 'difficulty', 'game_speed']);
    expect(el.querySelector('.dimensions-field')).not.toBeNull();
    expect(el.querySelector('#defineFruitRequiredCheckbox_k')).not.toBeNull();
    expect(el.querySelector('app-enemy-quantities')).not.toBeNull();
    expect(el.querySelector('app-on-die-parameters')).not.toBeNull();
    expect(el.querySelector('app-board')).toBeNull();
    expect(host.contains('section')).toBe(true);
  });

  it('offers the board in a map section, and no difficulty, end of game or separate dimensions (spec: Map without difficulty)', () => {
    create(new MapParameters(), 'map');

    expect(numberFields()).toEqual(['game_speed']);
    expect(el.querySelector('.dimensions-field')).toBeNull();
    expect(el.querySelector('#defineFruitRequiredCheckbox_k')).not.toBeNull();
    expect(el.querySelector('app-board')).not.toBeNull();
  });

  it('saves the fields of its scope when the parent saves, and reloads them on cancel', () => {
    const section = new AdventureGlobalParameters();
    section.loadConfiguration({ game_speed: 12, a: 1 });
    create(section, 'global');

    const difficulty = el.querySelector<HTMLInputElement>('#define_difficulty_k')!;
    difficulty.click();
    fixture.detectChanges();
    events.next(true);
    expect(section.getSnakeParams()).toEqual({ game_speed: 12, difficulty: 1, a: 1 });

    el.querySelector<HTMLInputElement>('#define_game_speed_k')!.click();
    fixture.detectChanges();
    events.next(false);
    fixture.detectChanges();
    expect(el.querySelector<HTMLInputElement>('#define_game_speed_k')!.checked).toBe(true);
    events.next(true);
    expect(section.gameSpeed).toBe(12);
  });
});
