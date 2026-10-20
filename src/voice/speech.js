import { splitWords } from './words.js';

/**
 * Live speech to text with the browser's SpeechRecognition (Chrome, Edge, Safari).
 * Calls onWords(words) with the whole sentence so far, again every time it grows or changes.
 * Restarts itself when the browser stops listening. `supported` is false in Firefox.
 */
export class Speech {
  constructor({ onWords, onState }) {
    const Ctor = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
    this.supported = !!Ctor;
    this.onWords = onWords;
    this.onState = onState || (() => {});
    this.wanted = false;
    this.lang = 'en-US';
    if (!Ctor) return;
    const rec = (this.rec = new Ctor());
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      // the last result is the sentence being spoken; earlier ones are finished sentences
      const last = e.results[e.results.length - 1];
      this.onWords(splitWords(last[0].transcript));
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        this.wanted = false;
        this.onState('denied');
      }
    };
    rec.onend = () => {
      if (this.wanted) setTimeout(() => this.wanted && this._start(), 250);
    };
  }

  _start() {
    try {
      this.rec.lang = this.lang;
      this.rec.start();
      this.onState('listening');
    } catch {
      /* already running */
    }
  }

  start(lang) {
    if (!this.supported) return;
    this.lang = lang || this.lang;
    this.wanted = true;
    this._start();
  }

  /** Change language: restart the recognizer. */
  setLang(lang) {
    this.lang = lang;
    if (this.wanted) this.rec.abort(); // onend restarts it with the new language
  }
}
