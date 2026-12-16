import { MapParameters } from './mapParameters';
import {ISnakeParams} from './../interfaces/snakeParams'

export class GlobalMap implements ISnakeParams {

    get id(): number{
        return this._id;
    }
    mapName?            : string;  
    parametersGeneral   : MapParameters | null = null;
    parametersMobile    : MapParameters | null = null;
    parametersDesktop   : MapParameters | null = null;

    constructor(private _id: number ){
    }
    chargeConfiguration(configurationObject: any): void {
        if(typeof configurationObject.general !== 'undefined' && configurationObject.general !== null){
            this.parametersGeneral =  new MapParameters();
            this.parametersGeneral.chargeConfiguration(configurationObject.general);
        }
        if(typeof configurationObject.desktop !== 'undefined' && configurationObject.desktop !== null){
            this.parametersDesktop =  new MapParameters();
            this.parametersDesktop.chargeConfiguration(configurationObject.desktop);
        }
        if(typeof configurationObject.mobile !== 'undefined' && configurationObject.mobile !== null){
            this.parametersMobile =  new MapParameters();
            this.parametersMobile.chargeConfiguration(configurationObject.mobile);
        }if(typeof configurationObject.name === 'string'){
            this.mapName = configurationObject.name;
        }

    }

    getSnakeParams(): object {
        const returnValue: any= { name: this.mapName };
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
        return  returnValue;
    }


}