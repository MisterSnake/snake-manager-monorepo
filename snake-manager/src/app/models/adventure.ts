import { PreviewImageInfo } from './adventureDto';

export class Adventure{

    get id(){
        return this._id;
    }

 
    public description? : string; 
    /** Its preview images, the cover first, when it is being edited. */
    public previews: PreviewImageInfo[] = [];
    /** The versions of its preview images, the cover first, when it is in the list. */
    public previewVersions: string[] = [];
     
    constructor(private _id : number, public name: string, public details: unknown, public isNew = false,  description? : string, public dbId: string | null = null, public dateTime: string | null = null, public ready = false){
        this.description = description;
    }





}