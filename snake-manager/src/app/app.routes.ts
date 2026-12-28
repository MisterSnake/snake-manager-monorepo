import { Routes } from '@angular/router';
import { authGuardFn } from '@auth0/auth0-angular';
import { EditAdventureComponent } from './components/edit-adventure/edit-adventure.component';
import { HomeComponent } from './components/home/home.component';
import { AdventureListComponent } from './components/adventure-list/adventure-list.component';
import { MyTemplatesComponent } from './components/my-templates/my-templates.component';
import { UserTemplateDetailComponent, confirmLeaveTemplate } from './components/user-template-detail/user-template-detail.component';

export const routes: Routes = [
  {path: "Home", component: HomeComponent},
  {path: "Adventures", component: AdventureListComponent, canActivate: [authGuardFn]},
  {path: "Adventures/Edit/:id", component: EditAdventureComponent, canActivate: [authGuardFn]},
  {path: "templates/mine", component: MyTemplatesComponent, canActivate: [authGuardFn]},
  {path: "templates/mine/new", component: UserTemplateDetailComponent, canActivate: [authGuardFn], canDeactivate: [confirmLeaveTemplate]},
  {path: "templates/mine/:id", component: UserTemplateDetailComponent, canActivate: [authGuardFn], canDeactivate: [confirmLeaveTemplate]},
  // loaded on first use: not part of the initial bundle
  {path: "templates/unused", canActivate: [authGuardFn],
    loadComponent: () => import('./components/unused-graphics/unused-graphics.component').then(m => m.UnusedGraphicsComponent)},
  {path: "templates/public", canActivate: [authGuardFn],
    loadComponent: () => import('./components/public-templates/public-templates.component').then(m => m.PublicTemplatesComponent)},
  {path: "templates/public/:id", canActivate: [authGuardFn],
    loadComponent: () => import('./components/public-template-detail/public-template-detail.component').then(m => m.PublicTemplateDetailComponent)},
  {path: "", pathMatch: "full", redirectTo: "Home"},
];
