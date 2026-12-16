import {Validators, AbstractControl, ValidationErrors, AbstractControlOptions } from '@angular/forms'
import { ValidatorsService } from '../services/validators-service';


export class NumericValidationParameters{

    constructor(
        private _name : string,
         private _inputId: string, 
         private _step: number,
         private _min?: number,
         private _max?: number,
         private _onlyInteger = true,
         private _required  = true,
         private _path : string[] = null 
         
         ) {
            if(this._path == null){
                this._path = [this._inputId];
            }
            this._validatorService = new ValidatorsService();

         }

    private _validatorService: ValidatorsService;

    public get name() : string{
        return this._name;
    }

    public get inputId() : string{
        return this._inputId;
    }

    public get min() : number{
        return this._min;
    }

    public get max(): number{
        return this._max;
    }

    public get step(): number{
        return this._step;
    }

    public get onlyInteger(): boolean{
        return this._onlyInteger;
    }

    /** Follows the path down from `baseControl`, stopping at the deepest control that exists. */
    public controlSelector(baseControl: AbstractControl): AbstractControl{

        let control = baseControl;
        for(const propertyName of  this._path){
            const child = control.get(propertyName);
            if(child){
                control = child;
            }else{
                return control;
            }
        }
        return control;
    }


    public getReactiveFormValidators(): AbstractControlOptions{
        const validatorList :((control: AbstractControl) => ValidationErrors)[]= [];
        if(this._required){
            validatorList.push(Validators.required);
        }
        if(this.onlyInteger){
            validatorList.push( this._validatorService.isInteger);
        }
        if(this.min){
            validatorList.push(Validators.min(this.min));
        }
        if(this.max){
            validatorList.push(Validators.max(this.max));
        }
        return { validators: validatorList, updateOn: "blur" }
    }

}