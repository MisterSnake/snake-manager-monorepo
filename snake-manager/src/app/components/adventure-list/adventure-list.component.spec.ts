import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';

import { AdventureListComponent } from './adventure-list.component';
import { GamePlayerService } from '../../services/game-player.service';

describe('AdventureListComponent', () => {
  let component: AdventureListComponent;
  let fixture: ComponentFixture<AdventureListComponent>;
  const player = { play: vi.fn<(load: () => Promise<unknown>) => Promise<void>>() };

  beforeEach(async () => {
    player.play.mockClear();
    await TestBed.configureTestingModule({
      imports: [AdventureListComponent, ...testImports],
      providers: [...testProviders, { provide: GamePlayerService, useValue: player }],
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(AdventureListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // Regression: with OnPush, data that arrives from the API must be shown without any click.
  it('shows the adventures returned by the API as soon as they arrive', () => {
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url.endsWith('/adventures/mine'))
      .flush([{ _id: 'a1', name: 'first adventure', ready: false, date: '2026-12-14T18:38:37.573Z' }]);
    fixture.detectChanges();

    expect(component.adventures().length).toBe(1);
    expect(fixture.nativeElement.querySelector('.adventure-list').textContent).toContain('first adventure');
  });

  it('hides the Create button while a new adventure is being named', () => {
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url.endsWith('/adventures/mine')).flush([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.card-footer button')).not.toBeNull();

    component.createAdventure();
    fixture.detectChanges();

    expect(component.adventures().length).toBe(1);
    expect(fixture.nativeElement.querySelector('.card-footer button')).toBeNull();
  });

  function showDraft() {
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url.endsWith('/adventures/mine'))
      .flush([{ _id: 'a1', name: 'draft', ready: false, date: '2026-12-14T18:38:37.573Z' }]);
    fixture.detectChanges();
    return http;
  }
  const element = <T extends HTMLElement>(selector: string) => fixture.nativeElement.querySelector(selector) as T;

  it('plays a draft with the configuration stored on the server', async () => {
    const http = showDraft();

    element('.play-button').click();

    expect(player.play).toHaveBeenCalledOnce();
    const loading = player.play.mock.calls[0][0]();
    http.expectOne(r => r.url.endsWith('/adventures/a1')).flush({ configuration: '{"custom_maps": [], } // old' });
    await expect(loading).resolves.toEqual({ custom_maps: [] });
  });

  it('updates the badge after publishing from the preview', async () => {
    const http = showDraft();
    element('app-adventure-list-element li').click();
    await fixture.whenStable();
    const publish = element<HTMLInputElement>('app-adventure-preview input[type=checkbox]');
    publish.click();
    await fixture.whenStable();

    const buttons = Array.from(fixture.nativeElement.querySelectorAll('app-adventure-preview button')) as HTMLButtonElement[];
    buttons.find(b => b.textContent?.includes('Save'))!.click();
    http.expectOne(r => r.method === 'PATCH').flush({});
    await fixture.whenStable();

    expect(element('.badge').textContent?.trim()).toBe('Published');
  });
});
