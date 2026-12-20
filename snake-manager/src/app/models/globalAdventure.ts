import { AdventureGlobalParameters } from './adventureGlobalParameters'
import { GlobalMap } from './globalMap';
import {ISnakeParams} from './../interfaces/snakeParams'
import { JsonObject, asRecord, hasKeys, isRecord, isSet, str, templatedKeys, unknownKeys, withTemplated, withUnknownKeys } from '../utils'

const OWNED_KEYS = ['general_configurations', 'custom_maps'];
const DEVICE_OWNED_KEYS = ['_editor', 'general', 'desktop', 'mobile'];


export class GlobalAdventure implements ISnakeParams{ 


    public generalGlobalConfiguration: AdventureGlobalParameters | null = null;
    public mobileGlobalConfiguration: AdventureGlobalParameters | null = null;
    public desktopGlobalConfiguration: AdventureGlobalParameters | null = null;
    public mapList: GlobalMap[] | null = null;
    extra: JsonObject = {};
    /** `custom_maps` holding a template use (for example a shuffled map list), saved unchanged while no map is added. */
    templated: JsonObject = {};
    private generalConfigurationsExtra: JsonObject = {};
    /** The global section's id (`general_configurations._editor.id`), given when a configuration is loaded. */
    editorId: string | null = null;
    /** That `_editor`'s other keys, or the whole value when it is not an object. */
    private editor: unknown = {};

    loadConfiguration(configurationObject: unknown): void {
        const c = asRecord(configurationObject);
        const generalConfigurations = asRecord(c.general_configurations);
        this.extra = unknownKeys(c, OWNED_KEYS);
        this.templated = templatedKeys(c, ['custom_maps']);
        this.generalConfigurationsExtra = unknownKeys(generalConfigurations, DEVICE_OWNED_KEYS);
        if(isRecord(generalConfigurations._editor) || !isSet(generalConfigurations._editor)){
            const { id, ...editorExtra } = asRecord(generalConfigurations._editor);
            this.editorId = str(id) ?? crypto.randomUUID();
            this.editor = structuredClone(editorExtra);
        }else{
            this.editorId = null;
            this.editor = structuredClone(generalConfigurations._editor);
        }
        if(isSet(generalConfigurations.general)){
            this.generalGlobalConfiguration = new AdventureGlobalParameters();
            this.generalGlobalConfiguration.loadConfiguration(generalConfigurations.general);
        }
        if(isSet(generalConfigurations.desktop)){
            this.desktopGlobalConfiguration = new AdventureGlobalParameters();
            this.desktopGlobalConfiguration.loadConfiguration(generalConfigurations.desktop);
        }
        if(isSet(generalConfigurations.mobile)){
            this.mobileGlobalConfiguration = new AdventureGlobalParameters();
            this.mobileGlobalConfiguration.loadConfiguration(generalConfigurations.mobile);
        }
        if( Array.isArray(c.custom_maps)){
            this.mapList = [];
            let i = 1;
            for(const mapConf of c.custom_maps){
                if( mapConf !==null){
                    const mapVar = new GlobalMap(i++);
                    mapVar.loadConfiguration(mapConf);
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
        if(this.editorId !== null){
            generalConfigurations._editor = { ...structuredClone(asRecord(this.editor)), id: this.editorId };
        }else if(!isRecord(this.editor)){
            generalConfigurations._editor = structuredClone(this.editor);
        }
        if(hasKeys(generalConfigurations) || hasKeys(this.generalConfigurationsExtra)){
            returnValue.general_configurations = withUnknownKeys(generalConfigurations, this.generalConfigurationsExtra);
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
        const templated = returnValue.custom_maps === undefined ? this.templated : {};
        return withUnknownKeys(withTemplated(returnValue, templated), this.extra);
    }


}