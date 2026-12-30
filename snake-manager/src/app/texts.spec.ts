import { readSource, sourceFiles } from '../testing/source-files';

/** A whole word: the names of classes, ids and variables (`colour-card`, `mapColours`) are not texts. */
const BRITISH = /(?<![\w.$-])(?:colour(?:s|ed|ing|less)?|grey(?:s|er|est|ed)?|centre[sd]?|neighbours?|favourites?|behaviours?)(?![\w-])(?!: ')/gi;
const COMMENTS = /\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<![:'"`\w/])\/\/[^\n]*/g;

const british = (source: string) => source.replace(COMMENTS, '').match(BRITISH) ?? [];

describe('The texts of the editor (spec: site-theme, One spelling)', () => {
  it('finds a British form in a text, not in a comment nor in a name', () => {
    expect(british(`<p title="The map's colour">Greyer</p>`)).toEqual(['colour', 'Greyer']);
    expect(british(`<p class="colour-card" id="k_mapColours">{{tool.colour}}</p><!-- colour --> // centre\n/* grey */`)).toEqual([]);
  });

  it('use American spelling', () => {
    const files = sourceFiles('src/app').filter(path => /\.(ts|html)$/.test(path) && !/\.(spec|d)\.ts$/.test(path));
    expect(files.length).toBeGreaterThan(200);
    expect(files.flatMap(path => british(readSource(path)).map(word => `${path}: ${word}`))).toEqual([]);
  });
});
