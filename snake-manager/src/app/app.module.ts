import { BrowserModule } from '@angular/platform-browser';
import { NgModule, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { CampaignListComponent } from './components/campaign-list/campaign-list.component';
import { CampaignService } from './services/campaign.service';
import { EditCampaignComponent } from './components/edit-campaign/edit-campaign.component';
import { CampaignListElementComponent } from './components/campaign-list-element/campaign-list-element.component'
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { CampaignPreviewComponent } from './components/campaign-preview/campaign-preview.component';
import { EditCampaignParametersComponent } from './components/edit-campaign-parameters/edit-campaign-parameters.component';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { AccordionModule } from 'ngx-bootstrap/accordion';
import { BsDropdownModule } from 'ngx-bootstrap/dropdown';
import { ModalModule } from 'ngx-bootstrap/modal';
import { MinDirective } from './directives/min.directive';
import { MaxDirective } from './directives/max.directive';
import { NumberEditorComponent } from './components/number-editor/number-editor.component';
import { NumberValidationMessagesComponent } from './components/number-validation-messages/number-validation-messages.component';
import { JsonViewerComponent } from './components/json-viewer/json-viewer.component';
import { NavBarComponent } from './components/nav-bar/nav-bar.component';
import { MapListComponent } from './components/map-list/map-list.component';
import { MapEditorComponent } from './components/map-editor/map-editor.component';
import { MapListElementComponent } from './components/map-list-element/map-list-element.component';
import { EditMapParametersComponent } from './components/edit-map-parameters/edit-map-parameters.component';
import { ValidatorsService } from './services/validators-service';
import { DropDownButtonComponent } from './components/drop-down-button/drop-down-button.component';
import { EnemyQuantitiesComponent } from './components/enemy-quantities/enemy-quantities.component';
import { RangeDetailsComponent } from './components/range-details/range-details.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { OnDieParametersComponent } from './components/on-die-parameters/on-die-parameters.component';
import { BoardComponent } from './components/board/board.component';
import { WallsComponent } from './components/walls/walls.component';
import { OptionButtonService } from './services/option-button.service';
import { CommonModule } from '@angular/common';
import { ToastrModule } from 'ngx-toastr';
import { MatrixPrinter } from './pipes/matrix-printer.pipe';
import { HomeComponent } from './components/home/home.component';
import { HTTP_INTERCEPTORS } from '@angular/common/http';
import { AuthModule, AuthHttpInterceptor } from '@auth0/auth0-angular';
import { environment } from '../environments/environment';
import { DndModule } from 'ngx-drag-drop';
import { FruitListComponent } from './components/fruit-list/fruit-list.component';
import { FruitService } from './services/fruit.service';
import { FruitListElementComponent } from './components/fruit-list-element/fruit-list-element.component';
import { FruitListDetailComponent } from './components/fruit-list-detail/fruit-list-detail.component';

@NgModule({
  declarations: [
    AppComponent,
    CampaignListComponent,
    EditCampaignComponent,
    CampaignListElementComponent,  
    CampaignPreviewComponent,
    EditCampaignParametersComponent,
    MinDirective,
    MaxDirective,
    NumberEditorComponent,
    NumberValidationMessagesComponent,
    JsonViewerComponent,
    NavBarComponent,
    MapListComponent,
    MapEditorComponent,
    MapListElementComponent,
    EditMapParametersComponent,
    DropDownButtonComponent,
    EnemyQuantitiesComponent,
    RangeDetailsComponent,
    OnDieParametersComponent,
    BoardComponent,
    WallsComponent,
    MatrixPrinter,
    HomeComponent,
    FruitListComponent,
    FruitListElementComponent,
    FruitListDetailComponent
  ],
  imports: [
    BrowserModule,
    AppRoutingModule,
    FormsModule,
    BrowserAnimationsModule,
    AccordionModule,
    BsDropdownModule,
    ModalModule,
    ReactiveFormsModule,
    CommonModule,
    ToastrModule.forRoot(),
    DndModule,
    AuthModule.forRoot({
      domain: environment.oauth_domain,
      clientId: environment.oauth_client_id,
      authorizationParams: {
        redirect_uri: window.location.origin,
        audience: environment.oauth_audience
      },
      httpInterceptor: {
        // Attach the token to API calls when logged in; anonymous calls still go through
        allowedList: [{ uri: environment.baseUrl + '/*', allowAnonymous: true }]
      }
    })

  ],
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(withInterceptorsFromDi()),
    CampaignService,
    ValidatorsService,
    OptionButtonService,
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AuthHttpInterceptor,
      multi: true
    },
    FruitService
  ],
  bootstrap: [AppComponent]
})
export class AppModule { }
