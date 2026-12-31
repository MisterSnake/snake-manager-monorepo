import { AfterViewInit, ChangeDetectionStrategy, Component, computed, ElementRef, HostListener, inject, viewChild } from '@angular/core';
import { GamePlayerService } from '../../services/game-player.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-game-player',
  templateUrl: './game-player.component.html',
  styleUrls: ['./game-player.component.css']
})
export class GamePlayerComponent implements AfterViewInit {
  player = inject(GamePlayerService);
  private readonly overlay = viewChild.required<ElementRef<HTMLElement>>('overlay');
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');

  /** A touch device has no Enter key, which in the pause of the game goes back to full screen. */
  private readonly touch = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;

  readonly offersExit = computed(() => !this.player.leavesFromGame() && (this.player.state() === 'paused' || this.player.cleared()));
  readonly offersFullscreen = computed(() => this.player.state() === 'paused' && (this.touch || !this.player.leavesFromGame()));

  ngAfterViewInit() {
    this.player.attach(this.overlay().nativeElement, this.stage().nativeElement);
  }

  @HostListener('document:fullscreenchange')
  onFullscreenChange() {
    this.player.onFullscreenChange();
  }
}
