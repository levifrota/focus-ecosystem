import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast.ts';
import { THEMES, THEME_IDS, FONT_SCALES, type Palette } from './themes.ts';
import { renderTokensCss } from './css.ts';

describe('contrastRatio', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
    expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
  });
});

const TEXT_TOKENS: (keyof Palette)[] = [
  'onSurface',
  'onSurfaceMuted',
  'accent',
  'success',
  'warning',
  'danger',
  'info',
];
const UI_TOKENS: (keyof Palette)[] = ['border', 'focusRing'];

describe.each(THEME_IDS)('theme %s', (id) => {
  const p = THEMES[id];
  const textMin = id === 'high-contrast' ? 7 : 4.5;

  it.each(TEXT_TOKENS)('%s is readable on surface and raised surface', (token) => {
    expect(contrastRatio(p[token], p.surface)).toBeGreaterThanOrEqual(textMin);
    expect(contrastRatio(p[token], p.surfaceRaised)).toBeGreaterThanOrEqual(
      id === 'high-contrast' ? 7 : 4.5,
    );
  });

  it.each(UI_TOKENS)('%s meets the 3:1 non-text contrast', (token) => {
    expect(contrastRatio(p[token], p.surface)).toBeGreaterThanOrEqual(3);
  });

  it('onAccent is readable on accent', () => {
    expect(contrastRatio(p.onAccent, p.accent)).toBeGreaterThanOrEqual(textMin);
  });
});

describe('colorblind themes', () => {
  it.each(['protanopia', 'deuteranopia', 'tritanopia', 'high-contrast'] as const)(
    '%s keeps success and danger apart by lightness, not only hue',
    (id) => {
      const p = THEMES[id];
      expect(contrastRatio(p.success, p.danger)).toBeGreaterThanOrEqual(1.4);
    },
  );
});

describe('renderTokensCss', () => {
  const css = renderTokensCss();

  it('emits a selector for every theme and font scale', () => {
    for (const id of THEME_IDS) expect(css).toContain(`[data-theme='${id}']`);
    for (const scale of Object.keys(FONT_SCALES)) expect(css).toContain(`[data-font-scale='${scale}']`);
  });

  it('maps tokens into the Tailwind theme', () => {
    expect(css).toContain('@theme inline');
    expect(css).toContain('--color-surface: var(--surface)');
  });
});
