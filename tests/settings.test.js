import { describe, expect, it } from 'vitest';
import defaults from '../config/defaults.json';
import presets from '../config/presets.json';
import { applyQuery, applySaved, loadSettings, presetSettings, SAVE_KEY } from '../src/config/settings.js';

const memoryStorage = (initial) => ({ getItem: (k) => (k === SAVE_KEY ? initial : null) });

describe('settings', () => {
  it('uses the shipped defaults when nothing is saved', () => {
    expect(loadSettings({ storage: memoryStorage(null) })).toEqual(defaults);
  });

  it('saved values override defaults; wrong types and unknown keys are ignored', () => {
    const p = applySaved({ ...defaults }, { spacing: 9, bg: 5, bogus: 1 });
    expect(p.spacing).toBe(9);
    expect(p.bg).toBe(defaults.bg);
    expect(p).not.toHaveProperty('bogus');
  });

  it('URL values win over saved ones and are coerced to the default type', () => {
    const p = loadSettings({
      search: '?spacing=12&showWord=false&shape=ring&dotSize=oops',
      storage: memoryStorage('{"spacing":9}'),
    });
    expect(p.spacing).toBe(12);
    expect(p.showWord).toBe(false);
    expect(p.shape).toBe('ring');
    expect(p.dotSize).toBe(defaults.dotSize); // NaN rejected
  });

  it('?preset= starts from that preset; record mode ignores saved values', () => {
    const p = loadSettings({
      search: '?record=1&preset=Fine%20rings',
      storage: memoryStorage('{"spacing":30}'),
      record: true,
    });
    expect(p.shape).toBe('ring');
    expect(p.spacing).toBe(presets['Fine rings'].spacing);
  });

  it('survives corrupt storage', () => {
    expect(loadSettings({ storage: memoryStorage('{not json') })).toEqual(defaults);
  });

  it('applyQuery ignores unknown keys', () => {
    expect(applyQuery({ a: 1 }, '?b=2')).toEqual({ a: 1 });
  });

  it('unknown preset names give the plain defaults', () => {
    expect(presetSettings('nope')).toEqual(defaults);
  });
});
