import { Campaign } from '../../models/campaign';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CampaignListElementComponent } from './campaign-list-element.component';

describe('CampaignListElementComponent', () => {
  let component: CampaignListElementComponent;
  let fixture: ComponentFixture<CampaignListElementComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ CampaignListElementComponent ],
      imports: testImports,
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(CampaignListElementComponent);
    component = fixture.componentInstance;
    component.campaign = new Campaign(1, 'Test campaign', null);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
