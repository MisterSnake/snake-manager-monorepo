import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AdventureService } from '../../services/adventure.service';
import { GamePlayerService } from '../../services/game-player.service';
import { PublishedListComponent } from './published-list.component';

describe('PublishedListComponent', () => {
  const adventure = (id: string, description?: string) => ({ _id: id, name: `name ${id}`, description, date: '', ready: true });
  const page = (n: number) => of({ items: [adventure(`${n}`, `about ${n}`)], page: n, limit: 20, total: 2, totalPages: 2 });
  const service = { getPublishedAdventures: vi.fn(), getAdventure: vi.fn() };
  const player = { play: vi.fn<(load: () => Promise<unknown>) => Promise<void>>() };

  function render() {
    TestBed.configureTestingModule({
      providers: [{ provide: AdventureService, useValue: service }, { provide: GamePlayerService, useValue: player }],
    });
    const fixture = TestBed.createComponent(PublishedListComponent);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    const click = (text: string) => {
      Array.from(element.querySelectorAll('button')).find(b => b.textContent?.includes(text))?.click();
      fixture.detectChanges();
    };
    return { element, click };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    service.getPublishedAdventures.mockImplementation(page);
  });

  it('lists a page and loads more', () => {
    const { element, click } = render();
    expect(element.textContent).toContain('name 1');
    expect(element.textContent).toContain('about 1');
    click('Load more');
    expect(element.textContent).toContain('name 2');
    expect(element.textContent).not.toContain('Load more');
  });

  it('alternates the thumbnail colours', () => {
    const { element, click } = render();
    click('Load more');
    const variants = Array.from(element.querySelectorAll('app-map-thumbnail .thumb'),
      t => t.classList.contains('thumb--green') ? 'green' : 'purple');
    expect(variants).toEqual(['green', 'purple']);
  });

  it('shows "No description" when an adventure has none', () => {
    service.getPublishedAdventures.mockReturnValue(of({ items: [adventure('1')], page: 1, limit: 20, total: 1, totalPages: 1 }));
    expect(render().element.textContent).toContain('No description');
  });

  it('plays an adventure whose configuration is text with comments', async () => {
    service.getAdventure.mockReturnValue(of({ ...adventure('1'), configuration: '{ /* c */ "a": "//x", }' }));
    render().click('PLAY');
    await expect(player.play.mock.calls[0][0]()).resolves.toEqual({ a: '//x' });
  });

  it('offers to retry when the list fails', () => {
    service.getPublishedAdventures.mockReturnValue(throwError(() => new Error('x')));
    const { element } = render();
    expect(element.textContent).toContain("Couldn't load the list.");
    expect(element.textContent).toContain('Retry');
  });

  it('says when there are no published adventures', () => {
    service.getPublishedAdventures.mockReturnValue(of({ items: [], page: 1, limit: 20, total: 0, totalPages: 0 }));
    expect(render().element.textContent).toContain('No published adventures yet.');
  });
});
