import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http'
import { environment } from '../../environments/environment';
import { Observable } from 'rxjs';


@Injectable({
  providedIn: 'root' 
})
export class AdventureService {
  private _http = inject(HttpClient);


  public  getMyAdventures() {
   return this._http.get(`${environment.baseUrl}/adventures/mine`);
  }

  public  getAdventure(dbId: string) {
    return this._http.get(`${environment.baseUrl}/adventures/${dbId}`);
  }

  public deleteAdventure(dbId){
    return this._http.delete(`${environment.baseUrl}/adventures/${dbId}`);
  }

  public createAdventure(adventureName: string){
    return this._http.post(`${environment.baseUrl}/adventures`,
    {
      "name": adventureName
    }
    );
  }

  public updateAdventure(dbId: string ,adventureName: string, adventureDescription : string = null, adventureParamaters: any = null, ready: boolean = null ){
 
    const updateParameters: any = {};
    if(adventureName !==  null){
      updateParameters.name = adventureName;
    } 
    if(adventureDescription !==  null){
      updateParameters.description = adventureDescription;
    } 
    if(adventureParamaters !==  null){
      updateParameters.configuration = adventureParamaters;
    } 
    if(ready !==  null){
      updateParameters.ready = ready;
    } 

    return this._http.patch(`${environment.baseUrl}/adventures/${dbId}`, updateParameters);
  }


}
