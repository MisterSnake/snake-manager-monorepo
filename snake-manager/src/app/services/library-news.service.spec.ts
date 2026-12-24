import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, of } from 'rxjs';
import { environment } from '../../environments/environment';
import { testImports, testProviders } from '../../testing/test-setup';
import { NavBarComponent } from '../components/nav-bar/nav-bar.component';
import { AuthService } from './auth.service';
import { LibraryNewsService } from './library-news.service';
import { UnusedGraphicsService } from './unused-graphics.service';
import { UserTemplateService } from './user-template.service';

const url = `${environment.baseUrl}/library-news`;
const generations = `${environment.baseUrl}/graphic-generations`;

describe('Badges of the nav bar (specs: graphic-generation, user-templates)', () => {
  let http: HttpTestingController;
  let signedIn: BehaviorSubject<boolean>;
  const settle = () => new Promise(resolve => setTimeout(resolve));

  function open() {
    signedIn = new BehaviorSubject(true);
    TestBed.configureTestingModule({
      imports: [...testImports], providers: [...testProviders, { provide: AuthService, useValue: { isAuthenticated$: signedIn, user$: of(null) } }]
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(NavBarComponent);
    const badge = (link: string) => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).querySelector(`.${link}-link .news-badge`)?.textContent ?? null;
    };
    const answer = async (unused_graphics: number, user_templates: number) => {
      http.expectOne({ method: 'GET', url }).flush({ unused_graphics, user_templates });
      await settle();
    };
    badge('my-templates');
    return { badge, answer };
  }

  it('shows how many graphics are new, in words too, until the list is opened (Two new graphics)', async () => {
    const { badge, answer } = open();
    await answer(0, 0);
    expect([badge('unused-graphics'), badge('my-templates')]).toEqual([null, null]);
    TestBed.inject(UnusedGraphicsService).changed();
    await answer(2, 0);
    expect([badge('unused-graphics'), badge('my-templates')]).toEqual(['2 new', null]);
    void TestBed.inject(LibraryNewsService).read('unused_graphics', ['2026-12-23T10:00:00.000Z', undefined, '2026-12-23T11:00:00.000Z']);
    const read = http.expectOne(`${url}/unused_graphics/read`);
    expect(read.request.body).toEqual({ until: '2026-12-23T11:00:00.000Z' });
    read.flush({ unused_graphics: 0, user_templates: 0 });
    await settle();
    expect(badge('unused-graphics')).toBeNull();
  });

  it('asks again after a graphic is saved or discarded (Saved from Unused graphics, New graphic discarded)', async () => {
    const { badge, answer } = open();
    await answer(2, 0);
    const unused = TestBed.inject(UnusedGraphicsService);
    void unused.save({ _id: 's', graphics: [] } as never, []);
    http.expectOne(`${generations}/s/save`).flush({ templates: [] });
    await settle();
    await answer(0, 2);
    expect([badge('unused-graphics'), badge('my-templates')]).toEqual([null, '2 new']);
    void unused.discard('g');
    http.expectOne(`${generations}/g`).flush(null);
    await settle();
    await answer(1, 2);
    expect(badge('unused-graphics')).toBe('1 new');
  });

  it('asks again after a template is created, as a conversion does, and not after an edit (Converted from a map, Edited template)', async () => {
    const { badge, answer } = open();
    await answer(0, 0);
    const library = TestBed.inject(UserTemplateService);
    library.create({ name: 'A', template_type: 'fruit_item', template: {} }).subscribe();
    http.expectOne(`${environment.baseUrl}/user-templates`).flush({ _id: 'a', name: 'A' });
    await answer(0, 1);
    expect(badge('my-templates')).toBe('1 new');
    library.update('a', { name: 'B' }).subscribe();
    http.expectOne(`${environment.baseUrl}/user-templates/a`).flush({ _id: 'a', name: 'B' });
    http.expectNone({ method: 'GET', url });
  });

  it('takes only the last answer, keeps the badge without one, and forgets it on sign-out', async () => {
    const { badge, answer } = open();
    const news = TestBed.inject(LibraryNewsService);
    const first = http.expectOne({ method: 'GET', url });
    void news.refresh();
    await answer(3, 0);
    first.flush({ unused_graphics: 1, user_templates: 0 });
    await settle();
    expect(badge('unused-graphics')).toBe('3 new');
    void news.refresh();
    http.expectOne({ method: 'GET', url }).error(new ProgressEvent('error'));
    await settle();
    expect(badge('unused-graphics')).toBe('3 new');
    signedIn.next(false);
    http.expectNone({ method: 'GET', url });
    expect(news.news()).toEqual({ unused_graphics: 0, user_templates: 0 });
  });
});
