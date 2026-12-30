import schema from '../engine/snake-engine.schema.json';
import { ENGINE_VARIABLES, fieldMoment, variablesAt } from './engineVariables';

describe('engine variables', () => {
  const offered = (field: string) => variablesAt(fieldMoment(field)).map(variable => variable.label);

  it('offers for the board width only what is known before the board (spec: Board size)', () => {
    expect(offered('dimensions')).toContain('Map level');
    for (const label of ['Board width', 'Fruits required', 'Score']) {
      expect(offered('dimensions')).not.toContain(label);
    }
  });

  it('offers the required fruits to an item, and not the score (spec: Item)', () => {
    expect(offered('add_score')).toContain('Fruits required');
    expect(offered('add_score')).not.toContain('Score');
  });

  it('says the speed is in milliseconds per turn (spec: Speed)', () => {
    const speed = ENGINE_VARIABLES.find(variable => variable.name === 'map_speed');
    expect(speed?.description).toContain('Milliseconds per turn');
    expect(speed?.description).toContain('not the game speed setting');
  });

  it('offers the difficulty and the variation of the map to the background, which is read after them, not to the base colour', () => {
    expect(offered('background_base_color')).toEqual(expect.arrayContaining(['Map level', 'Difficulty index', 'Colour variation']));
    expect(offered('background_base_color')).not.toContain('Background variation');
    expect(offered('base_color')).toContain('Map level');
    expect(offered('base_color')).not.toContain('Colour variation');
  });

  it('names the same variables as the engine schema', () => {
    const names = (definition: { pattern: string }) => /\((.*)\)/.exec(definition.pattern)![1].split('|');
    expect(ENGINE_VARIABLES.map(variable => variable.name).sort())
      .toEqual([...names(schema.$defs.engine_variable), ...names(schema.$defs.play_variable)].sort());
  });
});
