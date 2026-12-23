import { fieldLabel, fieldPathAt } from './parameterFields';

describe('fieldPathAt', () => {
  function body(html: string): HTMLElement {
    const root = document.createElement('div');
    root.innerHTML = html;
    return root;
  }

  it('joins the scopes around a marked field, with list indexes as numbers', () => {
    const root = body('<div data-param-scope="fail"><ul><li data-param-scope="1"><span data-param-field="ignore.times"><input id="f"></span></li></ul></div>');
    expect(fieldPathAt(root.querySelector('#f'), root)).toEqual(['fail', 1, 'ignore', 'times']);
  });

  it('reads an empty mark as the whole value, and nothing outside a mark', () => {
    const root = body('<div data-param-field=""><b id="w"></b></div><p data-param-scope="x"><i id="n"></i></p>');
    expect(fieldPathAt(root.querySelector('#w'), root)).toEqual([]);
    expect(fieldPathAt(root.querySelector('#n'), root)).toBeNull();
  });

  it('ignores scopes outside the body', () => {
    const outer = body('<div data-param-scope="outside"><section><span data-param-field="x" id="x"></span></section></div>');
    const root = outer.querySelector('section') as HTMLElement;
    expect(fieldPathAt(outer.querySelector('#x'), root)).toEqual(['x']);
  });
});

describe('fieldLabel', () => {
  const item = {
    on_eat: { add_score: 20, set_conditions: [{ map_condition_name: 'v', set_value: 1, repeat: 2 }] },
    repeat: 3,
    fail: [
      { template: { template_name: 'wide', margin: 2 } },
      { expand: 1, margin: 5, margin_variation: 0 },
      { ignore: true, times: 2 }
    ]
  };

  it('names an item\'s fields as the editors do', () => {
    expect(fieldLabel(item, ['on_eat', 'add_score'], 'fruit_item')).toBe('When it is eaten › Score');
    expect(fieldLabel(item, ['repeat'], 'fruit_item')).toBe('Copies');
    expect(fieldLabel(item, ['on_eat', 'set_conditions', 0, 'repeat'], 'fruit_item')).toBe('When it is eaten › Actions › Action 1 › How many times');
    expect(fieldLabel(item, ['fail', 1, 'margin_variation'], 'fruit_item')).toBe('When it cannot be placed › 2. Search › Lowered by, per rejected cell');
    expect(fieldLabel(item, ['fail', 2, 'times'], 'fruit_item')).toBe('When it cannot be placed › 3. Give up › At most (times)');
    expect(fieldLabel(item, ['fail', 0, 'template', 'margin'], 'fruit_item')).toBe('When it cannot be placed › 1. Template › template "wide" › its parameter "margin"');
  });

  it('names the entries of a body that is a list, and the whole body', () => {
    expect(fieldLabel([{ expand: 1, margin: 4 }], [0, 'margin'], 'fail_strategy_list')).toBe('1. Search › Minimum distance (cells)');
    expect(fieldLabel({ set_value: 1, repeat: 1 }, ['repeat'], 'action')).toBe('How many times');
    expect(fieldLabel(true, [], 'condition')).toBe('The whole condition');
  });

  it('writes a key the editors give no name as it is saved', () => {
    expect(fieldLabel({ unknown_key: 1 }, ['unknown_key'], 'fruit_item')).toBe('unknown_key');
  });
});
