import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { EditCampaignComponent } from './components/edit-campaign/edit-campaign.component';
import { HomeComponent } from './components/home/home.component';
import { CampaignListComponent } from './components/campaign-list/campaign-list.component';
import { authGuardFn } from '@auth0/auth0-angular';


const routes: Routes = [ 
  {path: "Home", component: HomeComponent},
  {path: "Adventures", component:  CampaignListComponent, canActivate: [authGuardFn]},
  {path: "Adventures/Edit/:id", component: EditCampaignComponent, canActivate: [authGuardFn] },

  {path:  "", pathMatch:  "full",redirectTo:  "Home"},
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
 