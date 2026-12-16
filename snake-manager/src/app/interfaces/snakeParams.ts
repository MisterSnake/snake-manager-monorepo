export interface ISnakeParams{
    /** The game JSON for this part of the configuration, or null when nothing is set (so it is left out). */
    getSnakeParams(): object | number | null;
    /** Reads this part of the game JSON. It is open-ended (see utils.ts), so only the known keys are picked out. */
    chargeConfiguration(configurationObject: unknown):void;
}
