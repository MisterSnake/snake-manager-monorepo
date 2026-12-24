import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

/** How many entries reached each list since the user last opened it. */
export interface LibraryNews {
  unused_graphics: number;
  user_templates: number;
}

const NOTHING: LibraryNews = { unused_graphics: 0, user_templates: 0 };

/**
 * The badges of Unused graphics and My Templates in the nav bar. Asked for when the user signs in and after what can
 * change them, not by polling. Without an answer the badges stay as they are.
 */
@Injectable({ providedIn: 'root' })
export class LibraryNewsService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.baseUrl}/library-news`;

  readonly news = signal<LibraryNews>(NOTHING);
  private signedIn = false;
  /** Raised with each request: only the answer to the last one counts. */
  private requests = 0;

  constructor() {
    inject(AuthService).isAuthenticated$.pipe(takeUntilDestroyed()).subscribe(signedIn => {
      this.signedIn = signedIn;
      this.requests++;
      this.news.set(NOTHING);
      void this.refresh();
    });
  }

  refresh(): Promise<void> {
    return this.ask(() => this.http.get<LibraryNews>(this.url));
  }

  /** The user is looking at a list whose entries arrived at `dates`: what arrives later is still new. */
  async read(list: keyof LibraryNews, dates: readonly (string | undefined)[]): Promise<void> {
    const times = dates.map(date => Date.parse(date ?? '')).filter(time => !Number.isNaN(time));
    if (times.length > 0) {
      const until = new Date(times.reduce((a, b) => Math.max(a, b))).toISOString();
      await this.ask(() => this.http.post<LibraryNews>(`${this.url}/${list}/read`, { until }));
    }
  }

  private async ask(request: () => Observable<LibraryNews>): Promise<void> {
    if (!this.signedIn) {
      return;
    }
    const run = ++this.requests;
    try {
      const news = await firstValueFrom(request());
      if (run === this.requests) {
        this.news.set(news);
      }
    } catch {
      // the next event asks again
    }
  }
}
