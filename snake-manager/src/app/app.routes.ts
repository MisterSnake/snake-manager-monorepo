import { Routes } from '@angular/router';
import { authGuardFn } from '@auth0/auth0-angular';
import { EditAdventureComponent } from './components/edit-adventure/edit-adventure.component';
import { HomeComponent } from './components/home/home.component';
import { AdventureListComponent } from './components/adventure-list/adventure-list.component';

export const routes: Routes = [
  {path: "Home", component: HomeComponent},
  {path: "Adventures", component: AdventureListComponent, canActivate: [authGuardFn]},
  {path: "Adventures/Edit/:id", component: EditAdventureComponent, canActivate: [authGuardFn]},
  {path: "", pathMatch: "full", redirectTo: "Home"},
];
