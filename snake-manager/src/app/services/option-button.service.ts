import { Injectable } from '@angular/core';
import { eSelectButton } from '../enums/eSelectButton';
import { eEnemyType } from '../enums/eEnemyType';

@Injectable({
  providedIn: 'root'
})
export class OptionButtonService {

 
    private blue = 'btn-outline-primary'
    private red ='btn-outline-danger'
    private yellow='btn-outline-warning'
    private green='btn-outline-success'
    private gray='btn-outline-secondary'
    private black='btn-outline-dark'
    private lightBlue='btn-outline-info'

    private fullBlue= 'btn-primary'
    private fullRed='btn-danger'
    private fullYellow='btn-warning'
    private fullGreen='btn-success'
    private fullGray='btn-secondary'
    private fullBlack='btn-black'
    private fullLightBlue='btn-info'
  

 


  /** null (nothing selected) gets the default style. */
  getStyle(option:eSelectButton | null) : string{
    switch(option){
      case eSelectButton.No:
      case eSelectButton.None:
        return this.red;
      case eSelectButton.Fixed:
      case eSelectButton.Range:
      case eSelectButton.DefineOnlyDimensions:
      case eSelectButton.DefineBoardWalls:
      case eSelectButton.SelectEnemyDirection:
        return this.blue;
      case eSelectButton.Yes:
      case eSelectButton.Free:
        return this.green;
      case eSelectButton.Walls:
        return this.fullGray;
      case eSelectButton.Snake:
        return this.fullGreen;
      case eSelectButton.Enemies:
      case eSelectButton.EnemyTypeRandom:
        return this.fullRed;
      case eSelectButton.Fruits:
      case eSelectButton.EnemyTypeNormal:
        return this.fullLightBlue
      case eSelectButton.Up:
      case eSelectButton.Down:
      case eSelectButton.Left: 
      case eSelectButton.Right: 
        return this.fullBlue
      case eSelectButton.BoardSync:
        return this.gray
    }
    return this.black;


  }

  /** null (nothing selected) has no text. */
  getButtonText(option:eSelectButton | null): string{
    if(option === null){
      return '';
    }
    switch(option){
      case eSelectButton.DefineOnlyDimensions:
        return 'Only dimensions'; 
      case eSelectButton.DefineBoardWalls:
        return 'Draw Board';
      case eSelectButton.EnemyTypeNormal:
        return 'Normal Enemy Type';
      case eSelectButton.EnemyTypeRandom:
        return 'Erratic Enemy Type';
      case eSelectButton.SelectEnemyDirection:
        return 'Select Enemy Direction';
      case eSelectButton.BoardSync:
        return 'From board';
    }
    return eSelectButton[option];
  }

  getEnemyType(selectButton: eSelectButton): eEnemyType{
    switch(selectButton){
      case eSelectButton.EnemyTypeNormal:
        return eEnemyType.normal
      case eSelectButton.EnemyTypeRandom:
        return eEnemyType.erratic
    }
    return eEnemyType.normal
  }

  getEnemyTypeButton(enemyType: eEnemyType): eSelectButton{
    switch(enemyType){
      case eEnemyType.normal:
        return  eSelectButton.EnemyTypeNormal
      case eEnemyType.erratic:
        return eSelectButton.EnemyTypeRandom
    }
    return  eSelectButton.EnemyTypeNormal
  }
}
