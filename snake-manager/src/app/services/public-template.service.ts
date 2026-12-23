import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, firstValueFrom, map, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  KnownPublicTemplate, PublicGraphic, PublicTemplate, PublicTemplateFilters, PublicTemplatePage, PublicTemplateState, PublishPreview
} from '../models/publicTemplate';
import { UserTemplate } from '../models/userTemplate';
import { asRecord, num, str } from '../utils';

/** A publication request: the server builds the version from the saved state `source_hash` names. */
export interface Publication {
  source_hash: string;
  public_name?: string;
}

/**
 * Public templates, publishing and the creator name. `known` holds those the editor has had to name (the ones in use
 * and the ones picked), by id.
 */
@Injectable({ providedIn: 'root' })
export class PublicTemplateService {
  private readonly http = inject(HttpClient);
  private readonly url = () => `${environment.baseUrl}/public-templates`;

  readonly known = signal<ReadonlyMap<string, KnownPublicTemplate>>(new Map());
  private readonly asked = new Set<string>();

  /** What drawing each public graphic in use takes, by id; null for one that could not be loaded. */
  readonly graphics = signal<ReadonlyMap<string, PublicGraphic | null>>(new Map());
  private readonly askedGraphics = new Set<string>();

  list(filters: PublicTemplateFilters): Observable<PublicTemplatePage> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== '' && value !== false) {
        params = params.set(key, String(value));
      }
    }
    return this.http.get<PublicTemplatePage>(this.url(), { params });
  }

  get(id: string): Observable<PublicTemplate> {
    return this.http.get<PublicTemplate>(`${this.url()}/${id}`).pipe(tap(template => this.keep(template)));
  }

  /** What drawing a public graphic needs (graphic types only). */
  graphic(id: string): Observable<PublicGraphic> {
    return this.http.get<PublicGraphic>(`${this.url()}/${id}/graphic`);
  }

  /** Loads a public graphic into `graphics`, once. */
  ensureGraphic(id: string): void {
    if (this.askedGraphics.has(id)) {
      return;
    }
    this.askedGraphics.add(id);
    const keep = (graphic: PublicGraphic | null) => this.graphics.update(known => new Map(known).set(id, graphic));
    this.graphic(id).subscribe({ next: keep, error: () => keep(null) });
  }

  /** The other available versions, newest first. */
  alternatives(id: string): Observable<PublicTemplate[]> {
    return this.http.get<PublicTemplate[]>(`${this.url()}/${id}/alternatives`);
  }

  setState(id: string, state: Exclude<PublicTemplateState, 'removed'>): Observable<PublicTemplate> {
    return this.http.patch<PublicTemplate>(`${this.url()}/${id}/state`, { state }).pipe(tap(template => this.keep(template)));
  }

  versions(userTemplateId: string): Observable<PublicTemplate[]> {
    return this.http.get<PublicTemplate[]>(`${environment.baseUrl}/user-templates/${userTemplateId}/versions`);
  }

  /** The version publishing the saved template would create, its renames, and whether it is the one published last. */
  preview(userTemplateId: string): Observable<PublishPreview> {
    return this.http.post<PublishPreview>(`${environment.baseUrl}/user-templates/${userTemplateId}/publish-preview`, {});
  }

  publish(userTemplateId: string, publication: Publication): Observable<{ public_template: PublicTemplate; user_template: UserTemplate }> {
    return this.http.post<{ public_template: PublicTemplate; user_template: UserTemplate }>(
      `${environment.baseUrl}/user-templates/${userTemplateId}/publish`, publication);
  }

  creatorName(): Observable<string | null> {
    return this.http.get<{ creator_name: string | null }>(`${environment.baseUrl}/creator-profile/me`)
      .pipe(map(profile => profile.creator_name));
  }

  createCreatorName(creator_name: string): Observable<unknown> {
    return this.http.post(`${environment.baseUrl}/creator-profile`, { creator_name });
  }

  keep(template: KnownPublicTemplate): void {
    this.known.update(known => new Map(known).set(template._id, template));
  }

  /** Fetches the templates not known yet; one that cannot be fetched is left unknown and asked again next time. */
  async ensure(ids: Iterable<string>): Promise<void> {
    const missing = [...new Set(ids)].filter(id => !this.asked.has(id) && !this.known().has(id));
    await Promise.all(missing.map(async id => {
      this.asked.add(id);
      try {
        await firstValueFrom(this.get(id));
      } catch (error) {
        const removed = removedTemplate(id, error);
        if (removed === null) {
          this.asked.delete(id);
        } else {
          this.keep(removed);
        }
      }
    }));
  }

  /** Asks again for templates whose state may have changed. */
  async refresh(ids: Iterable<string>): Promise<void> {
    const list = [...ids];
    list.forEach(id => this.asked.delete(id));
    this.known.update(known => new Map([...known].filter(([id]) => !list.includes(id))));
    await this.ensure(list);
  }
}

/** What a 410 (removed) or 404 (unknown) answer says of a template; null for any other failure. */
function removedTemplate(id: string, error: unknown): KnownPublicTemplate | null {
  if (!(error instanceof HttpErrorResponse) || (error.status !== 410 && error.status !== 404)) {
    return null;
  }
  const body = asRecord(error.error);
  return {
    _id: id,
    state: 'removed',
    template_name: str(body['template_name']) ?? 'Unknown template',
    creator_name: str(body['creator_name']) ?? '',
    template_version: num(body['template_version'])
  };
}

/** The API's message for a failed request, or null. */
export function apiMessage(error: unknown): string | null {
  return error instanceof HttpErrorResponse ? str(asRecord(error.error)['message']) : null;
}
