import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, HostListener, inject, viewChild } from '@angular/core';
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

  ngAfterViewInit() {
    this.player.attach(this.overlay().nativeElement, this.stage().nativeElement);
  }

  @HostListener('document:fullscreenchange')
  onFullscreenChange() {
    this.player.onFullscreenChange();
  }
}
