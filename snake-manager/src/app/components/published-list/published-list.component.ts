import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import { ModalDirective, ModalModule } from 'ngx-bootstrap/modal';
import { AdventureDto } from '../../models/adventureDto';
import { AdventureService, loadPlayableConfiguration } from '../../services/adventure.service';
import { GamePlayerService } from '../../services/game-player.service';
import { AdventureImagesComponent } from '../adventure-images/adventure-images.component';
import { MapThumbnailComponent } from '../map-thumbnail/map-thumbnail.component';

/** Published adventures, ready to play. A click on a card shows all its images in a dialog. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AdventureImagesComponent, MapThumbnailComponent, ModalModule],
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

  private readonly dialog = viewChild.required<ModalDirective>('dialog');
  /** The adventure shown in the dialog, with its place in the list, which picks its generic board. */
  readonly opened = signal<{ adventure: AdventureDto; versions: string[]; index: number } | null>(null);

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

  open(adventure: AdventureDto, index: number) {
    this.opened.set({ adventure, versions: adventure.preview_versions ?? [], index });
    this.dialog().show();
  }

  play(adventure: AdventureDto) {
    void this.player.play(() => loadPlayableConfiguration(this.adventureService, adventure._id));
  }
}
