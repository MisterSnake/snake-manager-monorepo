import { MapParameters } from './mapParameters';
import {ISnakeParams} from './../interfaces/snakeParams'
import { JsonObject, asRecord, isSet, str, unknownKeys, withUnknownKeys } from '../utils'

const OWNED_KEYS = ['name', 'general', 'desktop', 'mobile'];

export class GlobalMap implements ISnakeParams {

    get id(): number{
        return this._id;
    }
    mapName?            : string;  
    parametersGeneral   : MapParameters | null = null;
    parametersMobile    : MapParameters | null = null;
    parametersDesktop   : MapParameters | null = null;
    extra: JsonObject = {};

    constructor(private _id: number ){
    }
    loadConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject);
        this.extra = unknownKeys(c, OWNED_KEYS);
        if(isSet(c.general)){
            this.parametersGeneral =  new MapParameters();
            this.parametersGeneral.loadConfiguration(c.general);
        }
        if(isSet(c.desktop)){
            this.parametersDesktop =  new MapParameters();
            this.parametersDesktop.loadConfiguration(c.desktop);
        }
        if(isSet(c.mobile)){
            this.parametersMobile =  new MapParameters();
            this.parametersMobile.loadConfiguration(c.mobile);
        }
        const name = str(c.name);
        if(name !== null){
            this.mapName = name;
        }
    }

    getSnakeParams(): object {
        const returnValue: JsonObject = { name: this.mapName };
        if(this.parametersGeneral !== null){
            const params = this.parametersGeneral.getSnakeParams();
            if(params !== null){
                returnValue.general = params;
            }
        }
        if(this.parametersDesktop !== null){
            const params = this.parametersDesktop.getSnakeParams();
            if(params !== null){
                returnValue.desktop = params;
            }
        }
        if(this.parametersMobile !== null){
            const params = this.parametersMobile.getSnakeParams();
            if(params !== null){
                returnValue.mobile = params;
            }
        }
        return withUnknownKeys(returnValue, this.extra);
    }


}