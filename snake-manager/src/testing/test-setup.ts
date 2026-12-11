import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { AccordionModule } from 'ngx-bootstrap/accordion';
import { BsDropdownModule } from 'ngx-bootstrap/dropdown';
import { ModalModule } from 'ngx-bootstrap/modal';
import { DndModule } from 'ngx-drag-drop';
import { ToastrModule } from 'ngx-toastr';
import { of } from 'rxjs';
import { AuthService } from '../app/services/auth.service';

/** Shared TestBed setup for component specs. */
export const testImports = [
  CommonModule,
  FormsModule,
  ReactiveFormsModule,
  AccordionModule,
  BsDropdownModule,
  ModalModule,
  DndModule,
  ToastrModule.forRoot(),
];

export const testProviders = [
  provideHttpClient(),
  provideHttpClientTesting(),
  provideRouter([]),
  provideAnimationsAsync('noop'),
  {
    provide: AuthService,
    useValue: { isAuthenticated$: of(false), user$: of(null), login() {}, logout() {} },
  },
];

/** Child components are not declared in unit tests; ignore their tags and bindings. */
export const testSchemas = [NO_ERRORS_SCHEMA];
