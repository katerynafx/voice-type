import { PALETTES } from '../config/constants.js';

/** Keyboard shortcuts. `app` supplies params, page, audio, panel and the change helpers. */
export function installKeys(app) {
  const { params, page } = app;
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    app.audio.start();
    switch (e.key) {
      case '1':
      case '2':
        params.mode = e.key === '1' ? 'dots' : 'blob';
        page.mode();
        break;
      case ' ': {
        e.preventDefault();
        const names = Object.keys(PALETTES);
        params.palette = names[(names.indexOf(params.palette) + 1) % names.length];
        page.palette();
        break;
      }
      case 't':
      case 'Enter':
        e.preventDefault();
        app.openTyping();
        return;
      case 'b':
        params.background = params.background === 'gradient' ? 'solid' : 'gradient';
        app.applyGradient();
        break;
      case 'w':
        params.showWord = !params.showWord;
        page.page();
        break;
      case 'm':
        params.sound = !params.sound;
        app.soundChanged();
        break;
      case 's':
        page.screenshot();
        break;
      case 'g':
        app.togglePanel();
        break;
      case '=':
      case '+':
      case '-':
        params.spacing = Math.max(4, Math.min(24, params.spacing + (e.key === '-' ? 1 : -1)));
        app.retarget();
        break;
      default:
        return;
    }
    app.changed();
  });
}
