import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { EnemyQuantitiesComponent } from './enemy-quantities.component';

describe('EnemyQuantitiesComponent', () => {
  let component: EnemyQuantitiesComponent;
  let fixture: ComponentFixture<EnemyQuantitiesComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [ EnemyQuantitiesComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(EnemyQuantitiesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
