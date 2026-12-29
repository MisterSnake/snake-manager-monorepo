import {Validators, AbstractControl, AbstractControlOptions, ValidatorFn } from '@angular/forms'
import { ValidatorsService } from '../services/validators-service';


export class NumericValidationParameters{

    constructor(
        private _name : string,
         private _inputId: string, 
         private _step: number,
         private _min: number | null = null,
         private _max: number | null = null,
         private _onlyInteger = true,
         private _required  = true,
         private _path : string[] = [_inputId]
         ) {}

    private _validatorService = new ValidatorsService();

    public get name() : string{
        return this._name;
    }

    public get inputId() : string{
        return this._inputId;
    }

    public get min() : number | null{
        return this._min;
    }

    public get max(): number | null{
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
        const validatorList: ValidatorFn[] = [];
        if(this._required){
            validatorList.push(Validators.required);
        }
        if(this.onlyInteger){
            validatorList.push( this._validatorService.isInteger);
        }
        if(this.min !== null){
            validatorList.push(Validators.min(this.min));
        }
        if(this.max !== null){
            validatorList.push(Validators.max(this.max));
        }
        return { validators: validatorList, updateOn: "blur" }
    }

}