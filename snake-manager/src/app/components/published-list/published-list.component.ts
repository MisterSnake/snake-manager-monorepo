import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdventureDto } from '../../models/adventureDto';
import { AdventureService } from '../../services/adventure.service';
import { GamePlayerService } from '../../services/game-player.service';
import { parseJsonWithComments } from '../../utils';
import { MapThumbnailComponent } from '../map-thumbnail/map-thumbnail.component';

/** Published adventures, ready to play. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MapThumbnailComponent],
  selector: 'app-published-list',
  templateUrl: './published-list.component.html',
  styleUrls: ['./published-list.component.css'],
})
export class PublishedListComponent {
  private adventureService = inject(AdventureService);
  private player = inject(GamePlayerService);

  readonly adventures = signal<AdventureDto[]>([]);
  readonly loading = signal(false);
  readonly failed = signal(false);
  private readonly page = signal(0);
  private readonly totalPages = signal(1);
  readonly hasMore = computed(() => this.page() < this.totalPages());

  constructor() {
    this.loadMore();
  }

  loadMore() {
    if (this.loading()) {
      return;
    }
    this.loading.set(true);
    this.failed.set(false);
    this.adventureService.getPublishedAdventures(this.page() + 1).subscribe({
      next: response => {
        this.adventures.update(list => [...list, ...response.items]);
        this.page.set(response.page);
        this.totalPages.set(response.totalPages);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      }
    });
  }

  play(adventure: AdventureDto) {
    void this.player.play(async () => {
      const { configuration } = await firstValueFrom(this.adventureService.getAdventure(adventure._id));
      return typeof configuration === 'string' ? parseJsonWithComments(configuration) : configuration;
    });
  }
}
