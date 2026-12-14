import { Pipe, PipeTransform } from '@angular/core';

@Pipe({name: 'matrixPrinter'})
export class MatrixPrinter implements PipeTransform {
  transform(value: string): string {   
    if (value){
      const regex = /"?walls"?:(\s*\[\s*(\[\s*(\d(\s*,)?\s*)*\s*\]\s*,?\s*)+\s*\])/gm
      const matches = [];
      let match = regex.exec(value);
      while (match != null) {
          matches.push(match[1]);
          match = regex.exec(value);
      }
      for (const text of matches){
        const formatedText  =  this.formatRows(text)
        value = value.replace(text,formatedText)
      }
    }
    return value;
  }

  private  formatRows(matrixText: string): string{
    const regex = /\[\s*(\d(\s*,)?\s*)*\s*\]\s*,?/gm
    const matches = [];
    let match = regex.exec(matrixText);
    while (match != null) {
        matches.push(match[0]);
        match = regex.exec(matrixText);
    }
    for (const text of matches){
      const formatedText  =  text.replace(/(\r\n|\n|\r|\s)/gm, "");
      matrixText = matrixText.replace(text,formatedText)
    }
    return matrixText
  }
  
}