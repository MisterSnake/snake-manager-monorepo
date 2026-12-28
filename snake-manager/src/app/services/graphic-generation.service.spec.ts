import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, of } from 'rxjs';
import { environment } from '../../environments/environment';
import { sampleGraphic, stubGraphics } from '../../testing/graphics';
import { testProviders } from '../../testing/test-setup';
import { EngineLoaderService } from '../engine/engine-loader.service';
import { CheckedGeneration } from '../models/graphicGeneration';
import { AuthService } from './auth.service';
import { UnusedGraphicsService } from './unused-graphics.service';
import { GraphicGenerationService, POLLING_INTERVAL } from './graphic-generation.service';

const url = `${environment.baseUrl}/graphic-generations`;
const generation = (status: string, more = {}) => ({ _id: 'g1', status, types: ['graphic_item'], animated: true, description: 'a coin', free_retries: 2, ...more });

describe('GraphicGenerationService (spec: graphic-generation)', () => {
  let service: GraphicGenerationService;
  let http: HttpTestingController;
  let signedIn: BehaviorSubject<boolean>;

  beforeEach(() => {
    vi.useFakeTimers();
    signedIn = new BehaviorSubject(true);
    TestBed.configureTestingModule({
      providers: [...testProviders, { provide: AuthService, useValue: { isAuthenticated$: signedIn, user$: of(null) } },
        { provide: EngineLoaderService, useValue: stubGraphics().loader }]
    });
    service = TestBed.inject(GraphicGenerationService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => vi.useRealTimers());

  const settle = () => vi.advanceTimersByTimeAsync(0);
  const answerQuota = () => http.match(`${url}/quota`).forEach(request => request.flush({ limit: 10, used: 1, available: true }));
  async function ask() {
    service.open({});
    service.request.update(request => ({ ...request, text: 'a coin' }));
    void service.generate();
    const post = http.expectOne({ method: 'POST', url });
    post.flush(generation('running'));
    await settle();
    answerQuota();
    await settle();
    return post.request.body as Record<string, unknown>;
  }

  it('asks every 3 seconds, also with the dialog closed, and keeps the result (Dialog closed while waiting)', async () => {
    expect(await ask()).toMatchObject({ types: ['graphic_item'], animated: true, description: 'a coin' });
    service.close();
    expect(service.current()!.status).toBe('running');
    await vi.advanceTimersByTimeAsync(POLLING_INTERVAL - 1);
    http.expectNone(`${url}/g1`);
    await vi.advanceTimersByTimeAsync(1);
    http.expectOne(`${url}/g1`).flush(generation('running'));
    await vi.advanceTimersByTimeAsync(POLLING_INTERVAL);
    // one failure does not end it
    http.expectOne(`${url}/g1`).error(new ProgressEvent('error'));
    await vi.advanceTimersByTimeAsync(POLLING_INTERVAL);
    const coin = sampleGraphic('graphic_item');
    http.expectOne(`${url}/g1`).flush(generation('ready', { graphics: [coin] }));
    await settle();
    service.open({});
    expect(service.current()).toMatchObject({ status: 'ready', problems: [], graphics: [{ name: coin.name }] });
    await vi.advanceTimersByTimeAsync(POLLING_INTERVAL * 3);
    http.expectNone(`${url}/g1`);
  });

  it('finds the generation in progress again (Page reloaded while waiting)', async () => {
    http.expectOne(`${url}?status=running`).flush({ items: [generation('running')], page: 1, totalPages: 1 });
    await settle();
    service.open({});
    expect(service.current()!.status).toBe('running');
    const changes = TestBed.inject(UnusedGraphicsService).changes;
    const before = changes();
    await vi.advanceTimersByTimeAsync(POLLING_INTERVAL);
    http.expectOne(`${url}/g1`).flush(generation('ready', { graphics: [sampleGraphic('graphic_item')] }));
    await settle();
    expect(service.current()!.status).toBe('ready');
    // the list and its badge are asked for again
    expect(changes()).toBe(before + 1);
  });

  it('does not lose a request sent while it was looking for one in progress', async () => {
    const looking = http.expectOne(`${url}?status=running`);
    await ask();
    looking.flush({ items: [{ ...generation('running'), _id: 'g0' }], page: 1, totalPages: 1 });
    await settle();
    expect(service.current()!._id).toBe('g1');
  });

  it('forgets a result that was saved, used or discarded elsewhere, unless the dialog is open', async () => {
    const unused = TestBed.inject(UnusedGraphicsService);
    const discard = async (id: string) => {
      void unused.discard(id);
      http.expectOne({ method: 'DELETE', url: `${url}/${id}` }).flush(null, { status: 404, statusText: 'Not found' });
      await settle();
    };
    const [first, second] = ['g1', 'g2'].map(id => ({ ...generation('ready'), _id: id, problems: [] }) as unknown as CheckedGeneration);
    service.previous.set([first]);
    service.current.set(second);
    await discard('g1');
    expect([service.previous(), service.current()]).toEqual([[], second]);
    service.target.set({});
    await discard('g2');
    expect(service.current()).toBe(second);
    service.close();
    await discard('g2');
    expect(service.current()).toBeNull();
  });

  it('stops asking and forgets everything when the user signs out', async () => {
    await ask();
    signedIn.next(false);
    await vi.advanceTimersByTimeAsync(POLLING_INTERVAL * 3);
    http.expectNone(`${url}/g1`);
    expect([service.current(), service.target(), service.quota(), service.request().text]).toEqual([null, null, null, '']);
  });

  it('sends again a request left without an answer with the same identifier, and a new one with another', async () => {
    service.request.update(request => ({ ...request, text: 'a coin' }));
    const send = async (answer: (post: ReturnType<HttpTestingController['expectOne']>) => void) => {
      void service.generate();
      const post = http.expectOne({ method: 'POST', url });
      answer(post);
      await settle();
      answerQuota();
      await settle();
      return (post.request.body as { request_id: string }).request_id;
    };
    const first = await send(post => post.error(new ProgressEvent('error')));
    expect(service.refusal()).toContain('could not be sent');
    const refused = await send(post => post.flush({ message: 'x', code: 'daily_limit' }, { status: 429, statusText: 'Too many' }));
    expect(refused).toBe(first);
    expect(service.refusal()).toBe('You have no generations left today.');
    expect(await send(post => post.flush(generation('running')))).not.toBe(first);
  });

  it('is not available when the quota cannot be read', async () => {
    void service.loadQuota();
    http.expectOne(`${url}/quota`).flush(null, { status: 404, statusText: 'Not found' });
    await settle();
    expect(service.quota()!.available).toBe(false);
  });

  it('ends as not served when the generation no longer exists', async () => {
    await ask();
    await vi.advanceTimersByTimeAsync(POLLING_INTERVAL);
    http.expectOne(`${url}/g1`).flush(null, { status: 404, statusText: 'Not found' });
    await settle();
    expect(service.current()!.status).toBe('unavailable');
  });
});
