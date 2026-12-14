export class Adventure{

    get id(){
        return this._id;
    }

 
    public description? : string; 
     
    constructor(private _id : number, public name: string, public details: any, public isNew = false,  description? : string, public dbId: string = null, public dateTime: number = null, public ready = false){
        this.description = description;
    }





}