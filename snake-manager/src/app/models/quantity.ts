import { ISnakeParams } from '../interfaces/snakeParams';

export class Quantity implements ISnakeParams{
    
    value1 : number = null;
    value2 : number = null;
    boardSync: boolean = false;

    constructor(){}
    chargeConfiguration(configurationObject: any): void {
        this.value1 = null;
        this.value2 = null;
       if(typeof configurationObject === 'number'){
           this.value1 = configurationObject;
           this.value2 = configurationObject;
           return;
       }
       if(typeof configurationObject.min === 'number'){
            this.value1 = configurationObject.min;
       }
       if(typeof configurationObject.max === 'number'){ 
            this.value2 = configurationObject.max;
        }
        if(typeof configurationObject._editor !== 'undefined'){
            if(typeof configurationObject._editor.board_sync === 'boolean' ){
                this.boardSync = configurationObject._editor.board_sync;
            }
        }
    }

    getSnakeParams(): object| number {
        if((typeof this.value1 !== 'number' || isNaN(this.value1)) && (typeof this.value2 !== 'number'|| isNaN(this.value1))){
            return null;
        }
        if(typeof this.value1 === 'number' &&  !isNaN(this.value1) && this.value1 === this.value2 && !this.boardSync){
            return this.value1;
        }
        let returnValue:any = {};
        if( typeof this.value1 === 'number' &&  !isNaN(this.value1)){
            returnValue.min = this.value1;
        }
        if( typeof this.value2 === 'number' &&  !isNaN(this.value2)){
            returnValue.max = this.value2;
        }
        if(this.boardSync){
            returnValue._editor = {board_sync : true};
        }
        return returnValue;
    }



}