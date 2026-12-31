import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdventureService } from './adventure.service';

/** A file as a `data:` address: the site's policy does not allow `blob:` ones in images. */
export function toDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error('The file cannot be read.'));
    reader.readAsDataURL(file);
  });
}

/** The preview images already read, as `data:` addresses: an `<img>` cannot send the session's token. */
@Injectable({ providedIn: 'root' })
export class PreviewImagesService {
  private adventures = inject(AdventureService);
  private images = new Map<string, Promise<string>>();

  /** Asks for each version once; one that failed is asked for again the next time. */
  load(adventureId: string, version: string): Promise<string> {
    const key = `${adventureId}/${version}`;
    let image = this.images.get(key);
    if (image === undefined) {
      image = firstValueFrom(this.adventures.getPreviewImage(adventureId, version)).then(toDataUrl);
      image.catch(() => this.images.delete(key));
      this.images.set(key, image);
    }
    return image;
  }

  /** One that has just been stored, which need not be asked for. */
  keep(adventureId: string, version: string, image: string): void {
    this.images.set(`${adventureId}/${version}`, Promise.resolve(image));
  }
}
