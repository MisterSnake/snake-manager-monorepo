import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import '../../../testing/test-setup';
import { stubVisibility } from '../../../testing/visibility';
import { AdventureService } from '../../services/adventure.service';
import { GamePlayerService } from '../../services/game-player.service';
import { PublishedListComponent } from './published-list.component';

describe('PublishedListComponent', () => {
  const adventure = (id: string, description?: string) => ({ _id: id, name: `name ${id}`, description, date: '', ready: true });
  const page = (n: number) => of({ items: [adventure(`${n}`, `about ${n}`)], page: n, limit: 20, total: 2, totalPages: 2 });
  const service = { getPublishedAdventures: vi.fn(), getAdventure: vi.fn(), getPreviewImage: vi.fn() };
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
    return { fixture, element, click };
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

  it('shows the image of the adventures that have one, and a generic board in the others (spec: Published list cards)', async () => {
    const visibility = stubVisibility();
    try {
      const items = [{ ...adventure('1'), preview_versions: ['v1', 'v2'] }, adventure('2')];
      service.getPublishedAdventures.mockReturnValue(of({ items, page: 1, limit: 20, total: 2, totalPages: 1 }));
      service.getPreviewImage.mockReturnValue(of(new Blob(['x'], { type: 'image/webp' })));
      const { fixture, element } = render();
      element.querySelectorAll('app-map-thumbnail').forEach(card => visibility.show(card));
      fixture.detectChanges();
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(Array.from(element.querySelectorAll('.thumb img'), image => image.getAttribute('src')))
          .toEqual(['data:image/webp;base64,eA==', 'assets/placeholder-map2.webp']);
      });
      expect(service.getPreviewImage).toHaveBeenCalledExactlyOnceWith('1', 'v1');
    } finally {
      visibility.restore();
    }
  });

  describe('a click on a card', () => {
    const items = [{ ...adventure('1', 'about'), preview_versions: ['v1', 'v2', 'v3'] }, { ...adventure('2'), preview_versions: [] }];
    beforeEach(() => {
      service.getPublishedAdventures.mockReturnValue(of({ items, page: 1, limit: 20, total: 2, totalPages: 1 }));
      service.getPreviewImage.mockReset().mockReturnValue(of(new Blob(['x'], { type: 'image/webp' })));
    });
    const openCard = ({ fixture, element }: ReturnType<typeof render>, index: number) => {
      element.querySelectorAll<HTMLButtonElement>('.open-card')[index].click();
      fixture.detectChanges();
      return element.querySelector('.adventure-dialog')!;
    };

    it('shows the adventure in a dialog, asks then for all its images, and plays nothing (spec: Opening a card)', () => {
      const list = render();
      expect(service.getPreviewImage).not.toHaveBeenCalled();
      const dialog = openCard(list, 0);
      expect(service.getPreviewImage.mock.calls).toEqual([['1', 'v1'], ['1', 'v2'], ['1', 'v3']]);
      expect(dialog.textContent).toContain('name 1');
      expect(dialog.textContent).toContain('about');
      expect(player.play).not.toHaveBeenCalled();
    });

    it('plays from the dialog, which closes', () => {
      const list = render();
      openCard(list, 0).querySelector<HTMLButtonElement>('.play-opened')!.click();
      list.fixture.detectChanges();
      expect(player.play).toHaveBeenCalledOnce();
      expect(list.fixture.componentInstance.opened()).toBeNull();
    });

    it('does not open with PLAY', () => {
      const list = render();
      list.click('PLAY');
      expect(player.play).toHaveBeenCalledOnce();
      expect(list.fixture.componentInstance.opened()).toBeNull();
    });

    it('shows the generic board without images (spec: Card without images)', () => {
      const dialog = openCard(render(), 1);
      expect(dialog.querySelector('img')?.getAttribute('src')).toBe('assets/placeholder-map2.webp');
      expect(service.getPreviewImage).not.toHaveBeenCalled();
    });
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
