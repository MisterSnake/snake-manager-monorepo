import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, firstValueFrom, map, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { NewUserTemplate, UserTemplate, UserTemplateSummary, UserTemplateUpdate } from '../models/userTemplate';

/**
 * The signed-in user's template library. `templates` holds every template with its body once loaded (the pickers, the
 * alerts and the editor's names need them), and follows the changes made through this service.
 */
@Injectable({ providedIn: 'root' })
export class UserTemplateService {
  private readonly http = inject(HttpClient);
  private readonly url = () => `${environment.baseUrl}/user-templates`;

  readonly templates = signal<readonly UserTemplate[]>([]);
  readonly loaded = signal(false);
  private loading: Promise<void> | null = null;

  /** Loads the library on first use; after a failure the next call tries again. */
  ensureLoaded(): Promise<void> {
    this.loading ??= this.load().catch((error: unknown) => {
      this.loading = null;
      throw error;
    });
    return this.loading;
  }

  private async load(): Promise<void> {
    const list = await firstValueFrom(this.list());
    const templates = list.length === 0 ? [] : await firstValueFrom(this.byIds(list.map(template => template._id)));
    this.templates.set(templates);
    this.loaded.set(true);
  }

  list(): Observable<UserTemplateSummary[]> {
    return this.http.get<UserTemplateSummary[]>(this.url());
  }

  byIds(ids: readonly string[]): Observable<UserTemplate[]> {
    return this.http.get<UserTemplate[]>(this.url(), { params: { ids: ids.join(',') } });
  }

  get(id: string): Observable<UserTemplate> {
    return this.http.get<UserTemplate>(`${this.url()}/${id}`).pipe(tap(template => this.keep(template)));
  }

  create(template: NewUserTemplate): Observable<UserTemplate> {
    return this.http.post<UserTemplate>(this.url(), template).pipe(tap(created => this.keep(created)));
  }

  update(id: string, changes: UserTemplateUpdate): Observable<UserTemplate> {
    return this.http.patch<UserTemplate>(`${this.url()}/${id}`, changes).pipe(tap(updated => this.keep(updated)));
  }

  /** Creates several templates that refer to each other by `key`, all or none; emits the id given to each key. */
  createBatch(templates: readonly (NewUserTemplate & { key: string })[]): Observable<Record<string, string>> {
    return this.http.post<{ ids: Record<string, string> }>(`${this.url()}/batch`, { templates }).pipe(map(response => response.ids));
  }

  /** Reloads the library (after a batch creation). */
  async reload(): Promise<void> {
    this.loading = null;
    await this.ensureLoaded();
  }

  private keep(template: UserTemplate): void {
    if (this.loaded()) {
      this.templates.update(list => [...list.filter(t => t._id !== template._id), template]
        .sort((a, b) => a.name.localeCompare(b.name)));
    }
  }
}
