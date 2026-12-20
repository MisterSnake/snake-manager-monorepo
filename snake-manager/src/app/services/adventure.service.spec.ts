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

  it('asks for the stored form to edit, and for the playable one to play', () => {
    service.getStoredAdventure('abc').subscribe();
    service.getAdventure('abc').subscribe();

    http.expectOne(`${environment.baseUrl}/adventures/abc?view=stored`).flush({});
    http.expectOne(`${environment.baseUrl}/adventures/abc`).flush({});
  });
});
