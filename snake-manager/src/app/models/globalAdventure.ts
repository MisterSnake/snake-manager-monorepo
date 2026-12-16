import { AdventureGlobalParameters } from './adventureGlobalParameters'
import { GlobalMap } from './globalMap';
import {ISnakeParams} from './../interfaces/snakeParams'
import { JsonObject, asRecord, isSet } from '../utils'


export class GlobalAdventure implements ISnakeParams{ 


    public generalGlobalConfiguration: AdventureGlobalParameters | null = null;
    public mobileGlobalConfiguration: AdventureGlobalParameters | null = null;
    public desktopGlobalConfiguration: AdventureGlobalParameters | null = null;
    public mapList: GlobalMap[] | null = null;

    chargeConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject);
        const generalConfigurations = asRecord(c.general_configurations);
        if(isSet(generalConfigurations.general)){
            this.generalGlobalConfiguration = new AdventureGlobalParameters();
            this.generalGlobalConfiguration.chargeConfiguration(generalConfigurations.general);
        }
        if(isSet(generalConfigurations.desktop)){
            this.desktopGlobalConfiguration = new AdventureGlobalParameters();
            this.desktopGlobalConfiguration.chargeConfiguration(generalConfigurations.desktop);
        }
        if(isSet(generalConfigurations.mobile)){
            this.mobileGlobalConfiguration = new AdventureGlobalParameters();
            this.mobileGlobalConfiguration.chargeConfiguration(generalConfigurations.mobile);
        }
        if( Array.isArray(c.custom_maps)){
            this.mapList = [];
            let i = 1;
            for(const mapConf of c.custom_maps){
                if( mapConf !==null){
                    const mapVar = new GlobalMap(i++);
                    mapVar.chargeConfiguration(mapConf);
                    this.mapList.push(mapVar);
                }
            }
        }
    }




    getSnakeParams(): object {
        const returnValue : JsonObject = {};
        const generalConfigurations: JsonObject = {};
        const generalSettings = this.generalGlobalConfiguration?.getSnakeParams() ?? null;
        if(generalSettings !== null){
            generalConfigurations.general = generalSettings;
        }
        const desktopSettings = this.desktopGlobalConfiguration?.getSnakeParams() ?? null;
        if(desktopSettings !== null){
            generalConfigurations.desktop = desktopSettings;
        }
        const mobileSettings = this.mobileGlobalConfiguration?.getSnakeParams() ?? null;
        if(mobileSettings !== null){
            generalConfigurations.mobile = mobileSettings;
        }
        if(Object.keys(generalConfigurations).length > 0){
            returnValue.general_configurations = generalConfigurations;
        }
        if(this.mapList !== null){
            const mapList: object[] = [];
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