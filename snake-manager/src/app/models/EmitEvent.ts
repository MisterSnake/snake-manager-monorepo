import { eEmitEvent } from '../enums/eEmitEvent';

/** What each event carries. */
export interface EmitEventPayloads {
    [eEmitEvent.updateJson]: null;
    [eEmitEvent.selectAdventure]: unknown;
    [eEmitEvent.saveComplete]: boolean;
    [eEmitEvent.changeBoardDefinedNormalEnemies]: number;
    [eEmitEvent.changeBoardDefinedRandomEnemies]: number;
    [eEmitEvent.changeBoardDefinedFruits]: number;
}

export class EmitEvent<E extends eEmitEvent = eEmitEvent> {

    constructor(public name: E, public value: EmitEventPayloads[E]) { }

}
