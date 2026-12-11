import { Pipe, PipeTransform } from '@angular/core';

@Pipe({name: 'matrixPrinter', standalone: false})
export class MatrixPrinter implements PipeTransform {
  transform(value: string): string {   
    if (value){
      var regex = /"?walls"?:(\s*\[\s*(\[\s*(\d(\s*,)?\s*)*\s*\]\s*,?\s*)+\s*\])/gm
      var matches = [];
      var match = regex.exec(value);
      while (match != null) {
          matches.push(match[1]);
          match = regex.exec(value);
      }
      for (let text of matches){
        let formatedText  =  this.formatRows(text)
        value = value.replace(text,formatedText)
      }
    }
    return value;
  }

  private  formatRows(matrixText: string): string{
    var regex = /\[\s*(\d(\s*,)?\s*)*\s*\]\s*,?/gm
    var matches = [];
    var match = regex.exec(matrixText);
    while (match != null) {
        matches.push(match[0]);
        match = regex.exec(matrixText);
    }
    for (let text of matches){
      let formatedText  =  text.replace(/(\r\n|\n|\r|\s)/gm, "");
      matrixText = matrixText.replace(text,formatedText)
    }
    return matrixText
  }
  
}