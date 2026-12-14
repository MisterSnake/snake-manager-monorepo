import { Routes } from '@angular/router';
import { authGuardFn } from '@auth0/auth0-angular';
import { EditCampaignComponent } from './components/edit-campaign/edit-campaign.component';
import { HomeComponent } from './components/home/home.component';
import { CampaignListComponent } from './components/campaign-list/campaign-list.component';

export const routes: Routes = [
  {path: "Home", component: HomeComponent},
  {path: "Adventures", component: CampaignListComponent, canActivate: [authGuardFn]},
  {path: "Adventures/Edit/:id", component: EditCampaignComponent, canActivate: [authGuardFn]},
  {path: "", pathMatch: "full", redirectTo: "Home"},
];
