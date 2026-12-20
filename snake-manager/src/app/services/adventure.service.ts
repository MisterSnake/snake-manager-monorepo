import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { parseJsonWithComments } from '../utils';
import { AdventureDto, AdventurePage, AdventureUpdate } from '../models/adventureDto';


/** An adventure's stored configuration as the game takes it: an old one may be saved as text. */
export async function loadPlayableConfiguration(service: AdventureService, dbId: string): Promise<unknown> {
  const { configuration } = await firstValueFrom(service.getAdventure(dbId));
  return typeof configuration === 'string' ? parseJsonWithComments(configuration) : configuration;
}

@Injectable({
  providedIn: 'root' 
})
export class AdventureService {
  private _http = inject(HttpClient);


  public  getMyAdventures() {
   return this._http.get<AdventureDto[]>(`${environment.baseUrl}/adventures/mine`);
  }

  public getPublishedAdventures(page: number, limit = 20) {
    return this._http.get<AdventurePage>(`${environment.baseUrl}/adventures`, { params: { page, limit } });
  }

  public  getAdventure(dbId: string) {
    return this._http.get<AdventureDto>(`${environment.baseUrl}/adventures/${dbId}`);
  }

  /** The configuration as stored, with its library references, for editing (owner only). */
  public getStoredAdventure(dbId: string) {
    return this._http.get<AdventureDto>(`${environment.baseUrl}/adventures/${dbId}`, { params: { view: 'stored' } });
  }

  /** The configuration as playing it would give it, whether saved or not. */
  public expandConfiguration(dbId: string, configuration: object) {
    return this._http.post<{ configuration: Record<string, unknown> }>(`${environment.baseUrl}/adventures/${dbId}/expand`, { configuration });
  }

  public deleteAdventure(dbId: string){
    return this._http.delete(`${environment.baseUrl}/adventures/${dbId}`);
  }

  public createAdventure(adventureName: string){
    return this._http.post<AdventureDto>(`${environment.baseUrl}/adventures`,
    {
      "name": adventureName
    }
    );
  }

  // A null argument is left out of the PATCH.
  public updateAdventure(dbId: string ,adventureName: string | null, adventureDescription : string | null = null, adventureParameters: object | null = null, ready: boolean | null = null ){
 
    const updateParameters: AdventureUpdate = {};
    if(adventureName !==  null){
      updateParameters.name = adventureName;
    } 
    if(adventureDescription !==  null){
      updateParameters.description = adventureDescription;
    } 
    if(adventureParameters !==  null){
      updateParameters.configuration = adventureParameters;
    } 
    if(ready !==  null){
      updateParameters.ready = ready;
    } 

    return this._http.patch(`${environment.baseUrl}/adventures/${dbId}`, updateParameters);
  }


}
