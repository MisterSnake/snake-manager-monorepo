import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { EditCampaignComponent } from './components/edit-campaign/edit-campaign.component';
import { HomeComponent } from './components/home/home.component';
import { CampaignListComponent } from './components/campaign-list/campaign-list.component';
import { AuthGuard } from './guards/auth.guard';


const routes: Routes = [ 
  {path: "Home", component: HomeComponent},
  {path: "Adventures", component:  CampaignListComponent, canActivate: [AuthGuard]},
  {path: "Adventures/Edit/:id", component: EditCampaignComponent, canActivate: [AuthGuard] },

  {path:  "", pathMatch:  "full",redirectTo:  "Home"},
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
 