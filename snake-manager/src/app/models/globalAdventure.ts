import { AdventureGlobalParameters } from './adventureGlobalParameters'
import { Adventure } from './adventure'
import { GlobalMap } from './globalMap';
import {ISnakeParams} from './../interfaces/snakeParams'


export class GlobalAdventure implements ISnakeParams{ 


    public generalGlobalConfiguration: AdventureGlobalParameters = null;
    public mobileGlobalConfiguration: AdventureGlobalParameters = null;
    public desktopGlobalConfiguration: AdventureGlobalParameters = null;
    public mapList: GlobalMap[] = null;

    constructor(){}

    chargeConfiguration(configurationObject: any): void {
        if(typeof configurationObject.general_configurations !== 'undefined' && configurationObject.general_configurations !== null){
            if(typeof configurationObject.general_configurations.general !== 'undefined' && configurationObject.general_configurations.general !== null){
                this.generalGlobalConfiguration = new AdventureGlobalParameters();
                this.generalGlobalConfiguration.chargeConfiguration(configurationObject.general_configurations.general);
            }
            if(typeof configurationObject.general_configurations.desktop !== 'undefined' && configurationObject.general_configurations.desktop !== null){
                this.desktopGlobalConfiguration = new AdventureGlobalParameters();
                this.desktopGlobalConfiguration.chargeConfiguration(configurationObject.general_configurations.desktop);
            }
            if(typeof configurationObject.general_configurations.mobile !== 'undefined' && configurationObject.general_configurations.mobile !== null){
                this.mobileGlobalConfiguration = new AdventureGlobalParameters();
                this.mobileGlobalConfiguration.chargeConfiguration(configurationObject.general_configurations.mobile);
            }
        }
        if( Array.isArray(configurationObject.custom_maps)){
            this.mapList = [];
            let i = 1;
            for(const mapConf of configurationObject.custom_maps){
                if( mapConf !==null){
                    const mapVar = new GlobalMap(i++);
                    mapVar.chargeConfiguration(mapConf);
                    this.mapList.push(mapVar);
                }
            }
        }
    }




    getSnakeParams(): object {
        const returnValue : any = {};
        let hasGlobalValues = false;
        if(this.generalGlobalConfiguration !== null || this.desktopGlobalConfiguration !== null || this.mobileGlobalConfiguration !== null){
            returnValue.general_configurations = {};
        }
        if(this.generalGlobalConfiguration !== null){
            const generalSettings = this.generalGlobalConfiguration.getSnakeParams();
            if(generalSettings != null){
                returnValue.general_configurations.general = generalSettings;
                hasGlobalValues = true;
            }
        }
        if(this.desktopGlobalConfiguration !== null){
            const desktopSettings = this.desktopGlobalConfiguration.getSnakeParams();
            if(desktopSettings != null){
                returnValue.general_configurations.desktop = desktopSettings;
                hasGlobalValues = true;
            }
        }
        if(this.mobileGlobalConfiguration !== null){
            const mobileSettings = this.mobileGlobalConfiguration.getSnakeParams();
            if(mobileSettings != null){
                returnValue.general_configurations.mobile = mobileSettings;
                hasGlobalValues = true;
            }
        }
        if(!hasGlobalValues){
            delete returnValue.general_configurations;
        }
        if(this.mapList !== null){
            const mapList = [];
            for(const mapConf of this.mapList){
                mapList.push(mapConf.getSnakeParams());
            }
            if(mapList.length > 0){
                returnValue.custom_maps = mapList;
            }
        }
        return returnValue;
    }


}