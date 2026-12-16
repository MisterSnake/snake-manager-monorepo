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
});
