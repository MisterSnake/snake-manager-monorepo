import { CampaignGlobalParameters } from './campaignGlobalParameters'
import { Campaign } from './campaign'
import { GlobalMap } from './globalMap';
import {ISnakeParams} from './../interfaces/snakeParams'
import { isArray } from 'util';


export class GlobalCampaign implements ISnakeParams{ 


    public generalGlobalConfiguration: CampaignGlobalParameters = null;
    public mobileGlobalConfiguration: CampaignGlobalParameters = null;
    public desktopGlobalConfiguration: CampaignGlobalParameters = null;
    public mapList: GlobalMap[] = null;

    constructor(){}

    chargeConfiguration(configurationObject: any): void {
        if(typeof configurationObject.general_configurations !== 'undefined' && configurationObject.general_configurations !== null){
            if(typeof configurationObject.general_configurations.general !== 'undefined' && configurationObject.general_configurations.general !== null){
                this.generalGlobalConfiguration = new CampaignGlobalParameters();
                this.generalGlobalConfiguration.chargeConfiguration(configurationObject.general_configurations.general);
            }
            if(typeof configurationObject.general_configurations.desktop !== 'undefined' && configurationObject.general_configurations.desktop !== null){
                this.desktopGlobalConfiguration = new CampaignGlobalParameters();
                this.desktopGlobalConfiguration.chargeConfiguration(configurationObject.general_configurations.desktop);
            }
            if(typeof configurationObject.general_configurations.mobile !== 'undefined' && configurationObject.general_configurations.mobile !== null){
                this.mobileGlobalConfiguration = new CampaignGlobalParameters();
                this.mobileGlobalConfiguration.chargeConfiguration(configurationObject.general_configurations.mobile);
            }
        }
        if( isArray(configurationObject.custom_maps)){
            this.mapList = [];
            let i = 1;
            for(let mapConf of configurationObject.custom_maps){
                if( mapConf !==null){
                    let mapVar = new GlobalMap(i++);
                    mapVar.chargeConfiguration(mapConf);
                    this.mapList.push(mapVar);
                }
            }
        }
    }




    getSnakeParams(): object {
        let returnValue : any = {};
        let hasGlobalValues = false;
        if(this.generalGlobalConfiguration !== null || this.desktopGlobalConfiguration !== null || this.mobileGlobalConfiguration !== null){
            returnValue.general_configurations = {};
        }
        if(this.generalGlobalConfiguration !== null){
            let generalSettings = this.generalGlobalConfiguration.getSnakeParams();
            if(generalSettings != null){
                returnValue.general_configurations.general = generalSettings;
                hasGlobalValues = true;
            }
        }
        if(this.desktopGlobalConfiguration !== null){
            let desktopSettings = this.desktopGlobalConfiguration.getSnakeParams();
            if(desktopSettings != null){
                returnValue.general_configurations.desktop = desktopSettings;
                hasGlobalValues = true;
            }
        }
        if(this.mobileGlobalConfiguration !== null){
            let mobileSettings = this.mobileGlobalConfiguration.getSnakeParams();
            if(mobileSettings != null){
                returnValue.general_configurations.mobile = mobileSettings;
                hasGlobalValues = true;
            }
        }
        if(!hasGlobalValues){
            delete returnValue.general_configurations;
        }
        if(this.mapList !== null){
            let mapList = [];
            for(let mapConf of this.mapList){
                mapList.push(mapConf.getSnakeParams());
            }
            if(mapList.length > 0){
                returnValue.custom_maps = mapList;
            }
        }
        return returnValue;
    }


}