import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { CampaignPreviewComponent } from './campaign-preview.component';

describe('CampaignPreviewComponent', () => {
  let component: CampaignPreviewComponent;
  let fixture: ComponentFixture<CampaignPreviewComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [ CampaignPreviewComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(CampaignPreviewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
