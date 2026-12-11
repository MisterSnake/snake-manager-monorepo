import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { CampaignListElementComponent } from './campaign-list-element.component';

describe('CampaignListElementComponent', () => {
  let component: CampaignListElementComponent;
  let fixture: ComponentFixture<CampaignListElementComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [ CampaignListElementComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(CampaignListElementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
