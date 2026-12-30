import { readSource, sourceFiles } from '../../../testing/source-files';

/** Every button of the templates: its attributes and what is inside. */
const buttons = sourceFiles('src/app').filter(path => /\.(html|component\.ts)$/.test(path)).flatMap(path =>
  Array.from(readSource(path).matchAll(/<button\b((?:"[^"]*"|[^">])*)>([\s\S]*?)<\/button>/g), ([, attributes, content]) => ({ path, attributes, content })));

const luminance = (hex: string) => {
  const [red, green, blue] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

describe('Buttons of the graphics', () => {
  it('have the robot where they ask the AI (spec: graphic-generation, Mark of the AI)', () => {
    const asking = buttons.filter(({ attributes }) => /\(click\)="(?:generate|createVariant|askChange|generation\.retry|retry)\(/.test(attributes));
    expect(asking.map(({ path }) => path.split('/').at(-1)).sort()).toEqual([
      'graphic-generator.component.html', 'graphic-generator.component.html', 'graphic-generator.component.html', 'graphic-slot.component.html',
      'my-templates.component.html', 'template-library.component.html', 'template-library.component.html', 'unused-graphic.component.html',
      'unused-graphics.component.html', 'user-template-detail.component.html'
    ]);
    expect(asking.filter(({ content }) => !content.includes('<span class="fas fa-robot" aria-hidden="true"></span>'))).toEqual([]);
  });

  it('can be read on the solid color of Adjust', () => {
    const rule = /\.btn-adjust \{([^}]*)\}/.exec(readSource('src/theme.css'))![1];
    expect(rule).toContain('--bs-btn-color: #fff;');
    expect(rule).toContain('--bs-btn-bg: var(--ed-navy);');
    const navy = Array.from(readSource('src/styles.css').matchAll(/--ed-navy: (#[0-9a-f]{6});/g), ([, color]) => color);
    expect(navy.length).toBeGreaterThan(0);
    for (const color of navy) {
      expect(1.05 / (luminance(color) + 0.05)).toBeGreaterThan(4.5);
    }
  });
});
