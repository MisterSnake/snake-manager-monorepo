import { FormGroup } from '@angular/forms';
import { of } from 'rxjs';
import { MapParameters } from '../../models/mapParameters';
import { testImports, testProviders, testSchemas } from '../../../testing/test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BoardComponent, BoardControls } from './board.component';

describe('BoardComponent', () => {
  let component: BoardComponent;
  let fixture: ComponentFixture<BoardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BoardComponent, ...testImports],
      providers: testProviders,
      schemas: testSchemas
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(BoardComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('key', 'test');
    fixture.componentRef.setInput('inputGroup', new FormGroup<BoardControls>({}));
    fixture.componentRef.setInput('events', of(false));
    fixture.componentRef.setInput('parameters', new MapParameters());
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('keeps the unknown keys of dimensions defined without walls', () => {
    const parameters = new MapParameters();
    parameters.loadConfiguration({ dimensions: { size_x: 30, size_y: 20, wrap: true } });
    fixture.componentRef.setInput('parameters', parameters);
    fixture.detectChanges();
    component.generateDimensions();

    component.saveForm(true);

    expect(parameters.getSnakeParams()).toEqual({ dimensions: { size_x: 30, size_y: 20, wrap: true } });
  });

  it('saves a calculation as a side of a board without walls, and keeps it on cancel', () => {
    const parameters = new MapParameters();
    parameters.loadConfiguration({ dimensions: { size_x: 30, size_y: 20 } });
    fixture.componentRef.setInput('parameters', parameters);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const change = (id: string, value: string) => {
      const control = el.querySelector<HTMLSelectElement>('#' + id)!;
      control.value = value;
      control.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };

    change('dimension_x_test_kind', 'add');
    change('dimension_x_test_t0_type', 'engine');
    change('dimension_x_test_t0_engine', 'map_current_level');
    component.saveForm(true);

    expect(parameters.getSnakeParams()).toEqual({ dimensions: { size_x: { add: ['{{map_current_level}}', 0] }, size_y: 20 } });
    component.saveForm(false);
    fixture.detectChanges();
    expect(el.querySelector<HTMLSelectElement>('#dimension_x_test_kind')!.value).toBe('add');
  });
});
