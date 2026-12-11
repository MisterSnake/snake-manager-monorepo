import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http'
import { environment } from '../../environments/environment';
import { Observable } from 'rxjs';


@Injectable({
  providedIn: 'root' 
})
export class CampaignService {

  constructor(private _http: HttpClient) { }

  public  getCapaigns() {
   return this._http.get(`${environment.baseUrl}/campaigns?own=true`);
  }

  public  getCampaign(dbId: string) {
    return this._http.get(`${environment.baseUrl}/campaigns/${dbId}`);
  }

  public deleteCampaign(dbId){
    return this._http.delete(`${environment.baseUrl}/campaigns/${dbId}`);
  }

  public createCampaign(campaignName: string){
    return this._http.post(`${environment.baseUrl}/campaigns`,
    {
      "name": campaignName
    }
    );
  }

  public updateCampaign(dbId: string ,campaignName: string, campaignDescription : string = null, campaignParamaters: any = null, ready: boolean = null, mapQuantities = null ){
 
    let updateParameters: any = {};
    if(campaignName !==  null){
      updateParameters.name = campaignName;
    } 
    if(campaignDescription !==  null){
      updateParameters.description = campaignDescription;
    } 
    if(campaignParamaters !==  null){
      updateParameters.configuration = campaignParamaters;
    } 
    if(ready !==  null){
      updateParameters.ready = ready;
    } 
    if(mapQuantities != null){
      updateParameters.mapQuantities = mapQuantities;
    }

    return this._http.patch(`${environment.baseUrl}/campaigns/${dbId}`, updateParameters);
  }


}
