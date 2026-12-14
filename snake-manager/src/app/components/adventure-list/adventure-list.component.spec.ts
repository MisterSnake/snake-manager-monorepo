import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';

import { AdventureListComponent } from './adventure-list.component';

describe('AdventureListComponent', () => {
  let component: AdventureListComponent;
  let fixture: ComponentFixture<AdventureListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdventureListComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(AdventureListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // Regression: with OnPush, data that arrives from the API must be shown without any click.
  it('shows the adventures returned by the API as soon as they arrive', () => {
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url.endsWith('/adventures/mine'))
      .flush([{ _id: 'a1', name: 'first adventure', ready: false, date: '2026-12-14T18:38:37.573Z' }]);
    fixture.detectChanges();

    expect(component.adventures().length).toBe(1);
    expect(fixture.nativeElement.querySelector('.adventure-list').textContent).toContain('first adventure');
  });

  it('hides the Create button while a new adventure is being named', () => {
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url.endsWith('/adventures/mine')).flush([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.card-footer button')).not.toBeNull();

    component.createAdventure();
    fixture.detectChanges();

    expect(component.adventures().length).toBe(1);
    expect(fixture.nativeElement.querySelector('.card-footer button')).toBeNull();
  });
});
