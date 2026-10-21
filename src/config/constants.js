import { ORDERS } from '../sim/particles.js';
import gradients from '../../config/gradients.json';

export const GRADIENTS = gradients;

// Fixed option lists. config/controls.json refers to them by name ("options": "palettes").

export const PALETTES = {
  white: { bg: '#ffffff', ink: '#111111' },
  paper: { bg: '#f1f1f1', ink: '#0a0a0a' },
  night: { bg: '#111111', ink: '#f2efe9' },
  signal: { bg: '#ff4f2b', ink: '#1a1a1a' },
  klein: { bg: '#dfe8ff', ink: '#1b3cff' },
  moss: { bg: '#e9ffd6', ink: '#0f5132' },
  candy: { bg: '#ffd6ec', ink: '#7a00ff' },
};

export const SCALES = {
  'major pentatonic': [0, 2, 4, 7, 9],
  'minor pentatonic': [0, 3, 5, 7, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  'whole tone': [0, 2, 4, 6, 8, 10],
  japanese: [0, 1, 5, 7, 8],
};

export const ROOTS = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };

// big word fonts: panel name -> CSS font-family (web fonts are loaded in index.html)
export const FONTS = {
  'Arial Black': '"Arial Black", "Helvetica Neue", Arial, sans-serif',
  'Helvetica Neue': '"Helvetica Neue", Helvetica, Arial, sans-serif',
  Anton: 'Anton, Impact, sans-serif',
  'Bebas Neue': '"Bebas Neue", Impact, sans-serif',
  Unbounded: 'Unbounded, sans-serif',
  Syne: 'Syne, sans-serif',
  'Space Grotesk': '"Space Grotesk", sans-serif',
  'Playfair Display': '"Playfair Display", Georgia, serif',
  'Instrument Serif': '"Instrument Serif", Georgia, serif',
  Didot: 'Didot, "Bodoni 72", Georgia, serif',
  Futura: 'Futura, "Century Gothic", sans-serif',
  Impact: 'Impact, sans-serif',
  'Courier New': '"Courier New", Courier, monospace',
};

export const SHAPES = ['circle', 'square', 'diamond', 'ring', 'line'];

/** Option lists by the names used in config/controls.json. */
export const OPTIONS = {
  shapes: SHAPES,
  orders: ORDERS,
  gradients: Object.keys(GRADIENTS),
  palettes: Object.keys(PALETTES),
  scales: Object.keys(SCALES),
  roots: Object.keys(ROOTS),
  fonts: Object.keys(FONTS),
};
