import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditCampaignParametersComponent } from './edit-campaign-parameters.component';

describe('EditCampaignParametersComponent', () => {
  let component: EditCampaignParametersComponent;
  let fixture: ComponentFixture<EditCampaignParametersComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ EditCampaignParametersComponent ],
      imports: testImports,
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(EditCampaignParametersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
