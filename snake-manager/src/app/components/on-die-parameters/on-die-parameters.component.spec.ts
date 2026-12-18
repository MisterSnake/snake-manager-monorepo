import { FormGroup } from '@angular/forms';
import { of } from 'rxjs';
import { MapParameters } from '../../models/mapParameters';
import { eSelectButton } from '../../enums/eSelectButton';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OnDieControls, OnDieParametersComponent } from './on-die-parameters.component';

describe('OnDieParametersComponent', () => {
  let component: OnDieParametersComponent;
  let fixture: ComponentFixture<OnDieParametersComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OnDieParametersComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(OnDieParametersComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('key', 'test');
    fixture.componentRef.setInput('inputsOnDie', new FormGroup<OnDieControls>({}));
    fixture.componentRef.setInput('events', of(false));
    fixture.componentRef.setInput('mapParameters', new MapParameters());
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('saves into the loaded section, keeping the keys it does not model', () => {
    const parameters = new MapParameters();
    parameters.loadConfiguration({ on_die: { reset_item_list: true, message: 'x' } });
    fixture.componentRef.setInput('mapParameters', parameters);
    fixture.detectChanges();

    component.changeOptionList(eSelectButton.No);
    component.saveForm(true);
    expect(parameters.getSnakeParams()).toEqual({ on_die: { reset_item_list: false, message: 'x' } });

    component.defineResetRequiredItemList.set(false);
    component.saveForm(true);
    expect(parameters.getSnakeParams()).toEqual({ on_die: { message: 'x' } });
  });
});
