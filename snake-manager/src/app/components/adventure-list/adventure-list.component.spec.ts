import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';

import { By } from '@angular/platform-browser';
import { AdventureImagesComponent } from '../adventure-images/adventure-images.component';
import { MapThumbnailComponent } from '../map-thumbnail/map-thumbnail.component';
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

  it('gives each row the version of its image, draft or not (spec: Picture of each adventure)', () => {
    TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/adventures/mine')).flush([
      { _id: 'a1', name: 'draft', ready: false, date: '', preview_versions: ['v1', 'v2'] }, { _id: 'a2', name: 'without', ready: true, date: '' }]);
    fixture.detectChanges();
    expect(component.adventures().map(adventure => adventure.previewVersions)).toEqual([['v1', 'v2'], []]);
    const rows = fixture.debugElement.queryAll(By.directive(MapThumbnailComponent)).map(row => row.componentInstance as MapThumbnailComponent);
    expect(rows.map(row => [row.adventureId(), row.previewVersion()])).toEqual([['a1', 'v1'], ['a2', null]]);
  });

  it('shows all the images of the adventure that is opened (spec: Opening the details)', () => {
    TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/adventures/mine')).flush([
      { _id: 'a1', name: 'draft', ready: false, date: '', preview_versions: ['v1', 'v2'] }, { _id: 'a2', name: 'without', ready: true, date: '', preview_versions: [] }]);
    fixture.detectChanges();
    const shown = () => fixture.debugElement.queryAll(By.directive(AdventureImagesComponent)).map(({ componentInstance }) => componentInstance.versions());
    expect(shown()).toEqual([]);
    component.selectAdventure(component.adventures()[0]);
    fixture.detectChanges();
    expect(shown()).toEqual([['v1', 'v2']]);
    component.selectAdventure(component.adventures()[1]);
    fixture.detectChanges();
    expect(shown()).toEqual([]);
    expect(fixture.nativeElement.querySelector('.adventure-detail')).not.toBeNull();
  });

  it('hides the Create button while a new adventure is being named', () => {
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url.endsWith('/adventures/mine')).flush([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.create-adventure')).not.toBeNull();

    component.createAdventure();
    fixture.detectChanges();

    expect(component.adventures().length).toBe(1);
    expect(fixture.nativeElement.querySelector('.create-adventure')).toBeNull();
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

  it('closes the details with another click or key on the row, but not with its buttons (spec: Closing the details)', () => {
    showDraft();
    const click = (selector: string) => { element(selector).click(); fixture.detectChanges(); };

    click('.play-button');
    expect(element('.adventure-detail')).toBeNull();
    click('.item-name');
    expect(element('.adventure-detail')).not.toBeNull();
    click('.play-button');
    expect(element('.adventure-detail')).not.toBeNull();
    click('.item-name');
    expect(element('.adventure-detail')).toBeNull();

    for (const open of [true, false]) {
      element('.adventure-row').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      fixture.detectChanges();
      expect(element('.adventure-row').getAttribute('aria-expanded')).toBe(String(open));
    }
  });

  it('deletes the adventure whose details are open', () => {
    const http = showDraft();
    element('.item-name').click();
    fixture.detectChanges();
    element('.delete-adventure').click();
    component.confirmDeleteAdventure();

    http.expectOne(r => r.method === 'DELETE' && r.url.endsWith('/adventures/a1')).flush({});
    expect(component.adventures()).toEqual([]);
  });

  it('opens the details of the selected adventure right below it, only to read (spec: Details of an adventure)', async () => {
    TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/adventures/mine')).flush([
      { _id: 'a1', name: 'first', description: 'A long trip', ready: false, date: '2026-12-14T18:38:37.573Z' },
      { _id: 'a2', name: 'second', ready: true, date: '2026-12-13T18:38:37.573Z' }
    ]);
    fixture.detectChanges();
    expect(element('.adventure-detail')).toBeNull();

    element('app-adventure-list-element li').click();
    await fixture.whenStable();

    const detail = element('.adventure-detail');
    expect(detail.previousElementSibling?.textContent).toContain('first');
    expect(detail.textContent).toContain('A long trip');
    expect(detail.textContent).toContain('Created Dec 14, 2026');
    expect(detail.querySelector('input, textarea, select, button')).toBeNull();
    expect(element('.edit-adventure').getAttribute('href')).toBe('/Adventures/Edit/a1');
  });
});
