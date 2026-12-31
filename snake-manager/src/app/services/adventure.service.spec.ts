import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../environments/environment';
import { AdventureService } from './adventure.service';

describe('AdventureService', () => {
  let service: AdventureService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AdventureService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('adds, replaces, orders, deletes and asks for preview images', () => {
    const image = new Blob(['x'], { type: 'image/webp' });
    const images = `${environment.baseUrl}/adventures/abc/preview-images`;
    const sent = (url: string) => {
      const { request } = http.expectOne(url);
      return [request.method, request.body];
    };
    service.storePreviewImage('abc', image, { map_index: 0, fingerprint: 'f' }).subscribe();
    expect(sent(`${images}?map_index=0&fingerprint=f`)).toEqual(['POST', image]);
    service.storePreviewImage('abc', image, { fingerprint: 'f' }, 'v1').subscribe();
    expect(sent(`${images}/v1?fingerprint=f`)).toEqual(['PUT', image]);
    service.useAsCover('abc', 'v1').subscribe();
    expect(sent(`${images}/v1/cover`)).toEqual(['POST', null]);
    service.deletePreviewImage('abc', 'v2').subscribe();
    expect(sent(`${images}/v2`)).toEqual(['DELETE', null]);
    service.getPreviewImage('abc', 'v1').subscribe();
    const get = http.expectOne(`${images}/v1`);
    expect(get.request.responseType).toBe('blob');
    get.flush(image);
  });

  it('asks for the stored form to edit, and for the playable one to play', () => {
    service.getStoredAdventure('abc').subscribe();
    service.getAdventure('abc').subscribe();

    http.expectOne(`${environment.baseUrl}/adventures/abc?view=stored`).flush({});
    http.expectOne(`${environment.baseUrl}/adventures/abc`).flush({});
  });
});
