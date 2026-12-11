import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { EditCampaignParametersComponent } from './edit-campaign-parameters.component';

describe('EditCampaignParametersComponent', () => {
  let component: EditCampaignParametersComponent;
  let fixture: ComponentFixture<EditCampaignParametersComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [ EditCampaignParametersComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(EditCampaignParametersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
