import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, Subject, firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { GenerationPage, GraphicGeneration, graphicNameErrors } from '../models/graphicGeneration';
import { GraphicKind, GraphicOrigin } from '../models/templateLibrary';
import { UserTemplate } from '../models/userTemplate';
import { LibraryNewsService } from './library-news.service';
import { UserTemplateService } from './user-template.service';

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** The generated graphics that were not saved, used or discarded yet. */
@Injectable({ providedIn: 'root' })
export class UnusedGraphicsService {
  private readonly http = inject(HttpClient);
  private readonly library = inject(UserTemplateService);
  private readonly news = inject(LibraryNewsService);
  private readonly url = `${environment.baseUrl}/graphic-generations`;

  /** Raised when the list may have changed. */
  readonly changes = signal(0);
  private readonly leaving = new Subject<string>();
  /** The generations that were saved, used or discarded, by id. */
  readonly left: Observable<string> = this.leaving.asObservable();

  /** Something was generated, or is being generated. */
  changed(): void {
    this.changes.update(n => n + 1);
    void this.news.refresh();
  }

  list(page = 1, type?: GraphicKind): Promise<GenerationPage> {
    return firstValueFrom(this.http.get<GenerationPage>(this.url, { params: { page, ...(type !== undefined && { type }) } }));
  }

  /** The user's generation in progress, or null. */
  async running(): Promise<GraphicGeneration | null> {
    const { items } = await firstValueFrom(this.http.get<GenerationPage>(this.url, { params: { status: 'running' } }));
    return items.at(0) ?? null;
  }

  /** What is wrong with the names for new user templates, in order. */
  async nameErrors(names: readonly string[]): Promise<(string | null)[]> {
    await this.library.ensureLoaded();
    return graphicNameErrors(names, sameName, name => this.library.templates().some(template => sameName(template.name, name)));
  }

  /** Moves the graphics to the user's templates with these names, in order; all or none. */
  async save({ _id, graphics = [] }: GraphicGeneration, names: readonly string[]): Promise<UserTemplate[]> {
    const body = { names: Object.fromEntries(graphics.map((graphic, i) => [graphic.template_type, names[i]])) };
    const { templates } = await firstValueFrom(this.http.post<{ templates: UserTemplate[] }>(`${this.url}/${_id}/save`, body));
    this.library.add(templates);
    this.gone(_id);
    return templates;
  }

  /** Deletes the graphics for good. */
  async discard(id: string): Promise<void> {
    await this.unlessGone(this.http.delete(`${this.url}/${id}`));
    this.gone(id);
  }

  /** Takes out the graphics an adventure was saved with. One that cannot be taken out stays in the list. */
  async used(origins: readonly GraphicOrigin[]): Promise<void> {
    for (const id of new Set(origins.map(({ generation }) => generation))) {
      const types = [...new Set(origins.filter(({ generation }) => generation === id).map(({ type }) => type))];
      try {
        await this.unlessGone(this.http.post(`${this.url}/${id}/used`, { types }));
        this.gone(id);
      } catch {
        // the adventure has it: nothing is undone
      }
    }
  }

  /** One that no longer exists needs nothing more. */
  private async unlessGone(request: Observable<unknown>): Promise<void> {
    try {
      await firstValueFrom(request);
    } catch (error) {
      if (!(error instanceof HttpErrorResponse && error.status === 404)) {
        throw error;
      }
    }
  }

  private gone(id: string): void {
    this.leaving.next(id);
    this.changed();
  }
}
