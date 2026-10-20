import GUI from 'lil-gui';
import controls from '../../config/controls.json';
import { OPTIONS } from '../config/constants.js';
import { PRESETS } from '../config/settings.js';

/**
 * Build the settings panel from `config/controls.json`.
 * `handlers` maps the names used in that file (`onChange`, `action`) to functions;
 * `handlers.preset(name)` is called by the preset menu at the top.
 * `onAnyChange` runs after every change (autosave).
 */
export function createPanel(params, handlers, { onAnyChange } = {}) {
  const gui = new GUI({ title: 'Settings' });
  const need = (name) => {
    if (!handlers[name]) throw new Error(`panel: no handler "${name}"`);
    return handlers[name];
  };
  const options = (o) => (typeof o === 'string' ? OPTIONS[o] : o);

  // a menu that runs an action with the picked name (preset, ascii character set)
  const pick = (folder, label, list, fn) =>
    folder
      .add({ v: '' }, 'v', ['', ...list])
      .name(label)
      .onChange((v) => v && fn(v));

  pick(gui, 'preset', Object.keys(PRESETS), need('preset'));

  const folders = [];
  for (const folder of controls.folders) {
    const f = gui.addFolder(folder.name);
    folders.push(f);
    for (const c of folder.controls) {
      if (c.type === 'action') {
        const ctl = f.add({ run: () => need(c.action)(ctl) }, 'run').name(c.label);
        continue;
      }
      if (c.type === 'pick') {
        pick(f, c.label, options(c.options), need(c.action));
        continue;
      }
      let ctl;
      if (c.type === 'color') ctl = f.addColor(params, c.key);
      else if (c.type === 'select') ctl = f.add(params, c.key, options(c.options));
      else if (c.type === 'boolean' || c.type === 'text') ctl = f.add(params, c.key);
      else ctl = f.add(params, c.key, c.min, c.max, c.step);
      if (c.label) ctl.name(c.label);
      if (c.onChange) ctl.onChange(need(c.onChange));
    }
  }
  if (onAnyChange) gui.onChange(onAnyChange);
  folders.forEach((f) => f.close());
  gui.hide();

  return {
    gui,
    refresh: () => gui.controllersRecursive().forEach((c) => c.updateDisplay()),
    get open() {
      return !gui._hidden;
    },
    toggle(show = gui._hidden) {
      gui.show(show);
      return show;
    },
  };
}
