import { Campaign } from '../../models/campaign';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CampaignPreviewComponent } from './campaign-preview.component';

describe('CampaignPreviewComponent', () => {
  let component: CampaignPreviewComponent;
  let fixture: ComponentFixture<CampaignPreviewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ CampaignPreviewComponent ],
      imports: testImports,
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(CampaignPreviewComponent);
    component = fixture.componentInstance;
    component.campaign = new Campaign(1, 'Test campaign', null);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
