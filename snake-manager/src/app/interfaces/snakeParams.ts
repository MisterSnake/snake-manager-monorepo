export interface ISnakeParams{
    /** The game JSON for this part of the configuration, or null when nothing is set (so it is left out). */
    getSnakeParams(): object | number | null;
    chargeConfiguration(configurationObject: any):void;
}
