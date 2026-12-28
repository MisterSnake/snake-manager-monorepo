import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { EngineLoaderService } from '../engine/engine-loader.service';
import { resolveGraphic } from '../engine/graphic-resolution';
import type { TipoGrafica } from '../engine/snake-engine';
import {
  CheckedGeneration, GeneratedGraphic, GenerationQuota, GenerationRequest, GeneratorTarget, GraphicGeneration, ReportedProblem, SNAKE_TYPES
} from '../models/graphicGeneration';
import { asRecord, str } from '../utils';
import { AuthService } from './auth.service';
import { UnusedGraphicsService } from './unused-graphics.service';

/** How often the state of a generation in progress is asked for, in milliseconds. */
export const POLLING_INTERVAL = 3000;
/** What the API takes with a retry. */
const MAX_PROBLEMS = 20;
const MAX_PATH = 200;
const MAX_DETAIL = 300;

const NOT_AVAILABLE = 'Generating graphics is not available for now.';
const MESSAGES: Readonly<Record<string, string>> = {
  generation_in_progress: 'You already have a graphic in progress. Wait until it ends.',
  daily_limit: 'You have no generations left today.',
  generation_unavailable: NOT_AVAILABLE
};

const emptyRequest = (): GenerationRequest => ({ types: ['graphic_item'], animated: true, text: '', base: null });
const sameBase = (a: GeneratedGraphic | null, b: GeneratedGraphic | null) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The generation of graphics from words: the dialog's place and state, kept here so that closing it loses nothing. The
 * API works on a generation in the background and this asks for its state until it ends; the engine then checks the
 * graphics. A generation in progress is found again after a reload. Signing out forgets everything.
 */
@Injectable({ providedIn: 'root' })
export class GraphicGenerationService {
  private readonly http = inject(HttpClient);
  private readonly loader = inject(EngineLoaderService);
  private readonly unused = inject(UnusedGraphicsService);
  private readonly url = `${environment.baseUrl}/graphic-generations`;

  /** Where the dialog is open; null: closed. */
  readonly target = signal<GeneratorTarget | null>(null);
  /** The request as it is being written; kept until a graphic is accepted. */
  readonly request = signal<GenerationRequest>(emptyRequest());
  /** The generation in progress or its result; null: none. */
  readonly current = signal<CheckedGeneration | null>(null);
  /** The results before each change, the last one at the end. */
  readonly previous = signal<readonly CheckedGeneration[]>([]);
  /** Null until known. */
  readonly quota = signal<GenerationQuota | null>(null);
  readonly left = computed(() => {
    const quota = this.quota();
    return quota === null ? 0 : Math.max(0, quota.limit - quota.used);
  });
  /** True while a request is being sent. */
  readonly sending = signal(false);
  /** Why the last request was not taken. */
  readonly refusal = signal<string | null>(null);

  /** Raised to stop asking for the generation being followed. */
  private follows = 0;
  /** The last request without an answer: sent again with the same identifier, the API makes one generation. */
  private unanswered: { key: string; id: string } | null = null;

  constructor() {
    inject(AuthService).isAuthenticated$.pipe(takeUntilDestroyed()).subscribe(signedIn => {
      if (signedIn) {
        void this.resume();
      } else {
        this.target.set(null);
        this.forget();
        this.request.set(emptyRequest());
        this.quota.set(null);
      }
    });
    this.unused.left.pipe(takeUntilDestroyed()).subscribe(id => this.drop(id));
  }

  // ---------- the dialog ----------

  open(target: GeneratorTarget): void {
    const base = target.base ?? null;
    const written = this.request();
    let request = sameBase(written.base, base) ? written : { ...emptyRequest(), base };
    const kind = base?.template_type ?? target.kind;
    if (kind !== undefined && !(target.pair && request.types.length > 1)) {
      request = { ...request, types: [kind] };
    }
    this.request.set(request);
    this.refusal.set(null);
    this.target.set(target);
    void this.loadQuota();
    if (base !== null && request !== written) {
      void this.readAnimation(base);
    }
  }

  close(): void {
    this.target.set(null);
  }

  /** A variant moves as its base does, unless the author says otherwise. */
  private async readAnimation(base: GeneratedGraphic): Promise<void> {
    const animated = (await this.review(base))?.animada;
    if (animated !== undefined && sameBase(this.request().base, base)) {
      this.request.update(request => ({ ...request, animated }));
    }
  }

  async loadQuota(): Promise<void> {
    try {
      this.quota.set(await firstValueFrom(this.http.get<GenerationQuota>(`${this.url}/quota`)));
    } catch {
      this.quota.set({ limit: 0, used: 0, available: false });
    }
  }

  // ---------- requests ----------

  generate(): Promise<void> {
    const { types, animated, text, base } = this.request();
    return this.send('', { types, animated, description: text.trim(), ...(base !== null && { base }) }, () => this.previous.set([]));
  }

  /** A new generation from the result shown, which stays to go back to. */
  async change(instruction: string): Promise<void> {
    const result = this.current();
    if (result !== null) {
      await this.send(`/${result._id}/modify`, { instruction: instruction.trim() }, () => this.previous.update(list => [...list, result]));
    }
  }

  /** The same generation again, with what the engine found wrong. */
  async retry(): Promise<void> {
    const failed = this.current();
    if (failed !== null) {
      await this.send(`/${failed._id}/retry`, failed.problems.length > 0 ? { problems: failed.problems } : {});
    }
  }

  /** Back to the result before the last change. */
  goBack(): void {
    const result = this.previous().at(-1);
    if (result !== undefined) {
      this.follows++;
      this.refusal.set(null);
      this.previous.update(list => list.slice(0, -1));
      this.current.set(result);
    }
  }

  /** Leaves the generation and its earlier results, which stay in Unused graphics; the request stays written. */
  forget(): void {
    this.follows++;
    this.unanswered = null;
    this.refusal.set(null);
    this.previous.set([]);
    this.current.set(null);
  }

  /** The result stays in Unused graphics: the next request has the same type, without the text. */
  keepForLater(): void {
    this.forget();
    this.request.update(request => ({ ...request, text: '' }));
  }

  /** The result was accepted: the next request starts empty. */
  finish(): void {
    this.forget();
    this.request.set(emptyRequest());
    this.close();
  }

  /** Deletes the result for good. */
  async discard(): Promise<void> {
    const result = this.current();
    if (result !== null) {
      await this.unused.discard(result._id);
      this.forget();
    }
  }

  /** Shows a listed graphic that the engine refuses, and tries it again unless that would count: the author decides then. */
  async retryListed(failed: CheckedGeneration): Promise<void> {
    this.forget();
    this.current.set(failed);
    this.open({});
    if (failed.free_retries > 0) {
      await this.retry();
    }
  }

  /** A generation that was saved, used or discarded elsewhere is no longer a result to go back to. */
  private drop(id: string): void {
    // with the dialog open, it is the dialog that did it, and it goes on by itself
    if (this.target() !== null) {
      return;
    }
    this.previous.update(list => list.filter(result => result._id !== id));
    if (this.current()?._id === id) {
      this.forget();
    }
  }

  private async send(path: string, body: object, started: () => void = () => undefined): Promise<void> {
    if (this.sending()) {
      return;
    }
    const key = path + JSON.stringify(body);
    const id = this.unanswered?.key === key ? this.unanswered.id : crypto.randomUUID();
    this.unanswered = { key, id };
    this.sending.set(true);
    this.refusal.set(null);
    const follow = ++this.follows;
    try {
      const generation = await firstValueFrom(this.http.post<GraphicGeneration>(this.url + path, { ...body, request_id: id }));
      this.unanswered = null;
      if (follow === this.follows) {
        started();
        this.unused.changed();
        void this.follow(generation, follow);
      }
    } catch (error) {
      if (follow === this.follows) {
        this.refuse(error);
      }
    } finally {
      this.sending.set(false);
    }
    await this.loadQuotaWhile(follow);
  }

  private refuse(error: unknown): void {
    const status = error instanceof HttpErrorResponse ? error.status : 0;
    const code = error instanceof HttpErrorResponse ? str(asRecord(error.error)['code']) : null;
    if (status >= 400 && (status < 500 || code !== null)) {
      this.unanswered = null;
    }
    this.refusal.set((code === null ? undefined : MESSAGES[code])
      ?? (status >= 400 && status < 500 ? 'This request could not be taken. Change it and try again.' : 'The request could not be sent. Please try again.'));
  }

  /** The quota, unless the user signed out or dropped the generation meanwhile. */
  private async loadQuotaWhile(follow: number): Promise<void> {
    if (follow === this.follows) {
      await this.loadQuota();
    }
  }

  // ---------- following a generation ----------

  /** Follows the generation in progress when the editor does not know it, as after a reload. */
  async resume(): Promise<void> {
    if (this.current() !== null || this.sending()) {
      return;
    }
    const follow = ++this.follows;
    const running = await this.unused.running().catch(() => null);
    if (running !== null && follow === this.follows) {
      void this.follow(running, follow);
    }
  }

  private async follow(started: GraphicGeneration, follow: number): Promise<void> {
    let generation = started;
    const running = { ...started, status: 'running' as const, problems: [] };
    this.current.set(running);
    while (generation.status === 'running') {
      await new Promise(resolve => setTimeout(resolve, POLLING_INTERVAL));
      if (follow !== this.follows) {
        return;
      }
      const read = await this.read(started._id);
      if (follow !== this.follows) {
        return;
      }
      // one that no longer exists cannot end
      generation = read === 'gone' ? { ...generation, status: 'unavailable' } : read ?? generation;
    }
    const problems = await this.findProblems(generation);
    if (follow === this.follows) {
      this.current.set({ ...generation, problems });
      this.unused.changed();
      await this.loadQuota();
    }
  }

  /** The generation now; null when the API could not be reached, which the next time may solve. */
  private async read(id: string): Promise<GraphicGeneration | 'gone' | null> {
    try {
      return await firstValueFrom(this.get(id));
    } catch (error) {
      return error instanceof HttpErrorResponse && error.status === 404 ? 'gone' : null;
    }
  }

  private get(id: string): Observable<GraphicGeneration> {
    return this.http.get<GraphicGeneration>(`${this.url}/${id}`);
  }

  /** What the engine says is wrong; nothing without an engine that draws graphics (the preview then says so). */
  async findProblems({ graphics = [], animated }: Pick<GraphicGeneration, 'graphics' | 'animated'>): Promise<ReportedProblem[]> {
    const found: ReportedProblem[] = [];
    for (const graphic of graphics) {
      const review = await this.review(graphic);
      if (review === null) {
        continue;
      }
      const add = (code: string, path: string, detail: string) =>
        found.push({ graphic: graphic.template_type, code, path: path.slice(0, MAX_PATH), detail: detail.slice(0, MAX_DETAIL) });
      review.problemas.filter(problem => problem.gravedad === 'error').forEach(({ codigo, ruta, detalle }) => add(codigo, ruta, detalle));
      if (!animated && review.animada) {
        add('not_static', '', 'A static graphic was asked for, and this one moves.');
      }
    }
    return found.slice(0, MAX_PROBLEMS);
  }

  private async review(graphic: GeneratedGraphic) {
    const tools = await this.loader.loadGraphicsTools();
    if (tools === null) {
      return null;
    }
    try {
      return tools.revisarGrafica(resolveGraphic(graphic.template, graphic.inner_templates, {}, tools.resolverConfiguracion),
        { tipo: graphic.template_type.replace('graphic_', '') as TipoGrafica });
    } catch {
      return { valida: false, animada: false, problemas: [{ codigo: 'estructura' as const, gravedad: 'error' as const, ruta: '', detalle: 'Its templates cannot be applied.' }] };
    }
  }
}

/** True for a request of the snake's head and body together. */
export const isPair = (types: readonly string[]): boolean => types.join() === SNAKE_TYPES.join();
