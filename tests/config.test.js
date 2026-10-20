import { describe, expect, it } from 'vitest';
import defaults from '../config/defaults.json';
import controls from '../config/controls.json';
import presets from '../config/presets.json';
import { OPTIONS, PALETTES } from '../src/config/constants.js';

const all = controls.folders.flatMap((f) => f.controls).filter((c) => c.key);
const optionsOf = (c) => (typeof c.options === 'string' ? OPTIONS[c.options] : c.options);

describe('config consistency', () => {
  it('every control points at a real setting', () => {
    for (const c of all) expect(defaults, c.key).toHaveProperty(c.key);
  });

  it('every setting has exactly one control', () => {
    const keys = all.map((c) => c.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(Object.keys(defaults).filter((k) => !keys.includes(k))).toEqual([]);
  });

  it('defaults sit inside their slider ranges', () => {
    for (const c of all.filter((c) => c.min !== undefined)) {
      expect(defaults[c.key], c.key).toBeGreaterThanOrEqual(c.min);
      expect(defaults[c.key], c.key).toBeLessThanOrEqual(c.max);
    }
  });

  it('select defaults are one of their options, and named option lists exist', () => {
    for (const c of controls.folders.flatMap((f) => f.controls).filter((c) => c.options)) {
      expect(optionsOf(c), c.key || c.label).toBeInstanceOf(Array);
      if (c.key) expect(optionsOf(c), c.key).toContain(defaults[c.key]);
    }
    expect(Object.keys(PALETTES)).toContain(defaults.palette);
  });

  it('presets only set known keys, with the default type', () => {
    for (const [name, values] of Object.entries(presets)) {
      for (const [k, v] of Object.entries(values)) {
        expect(defaults, `${name}.${k}`).toHaveProperty(k);
        expect(typeof v, `${name}.${k}`).toBe(typeof defaults[k]);
      }
    }
  });
});
