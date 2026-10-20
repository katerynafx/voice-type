import './styles/main.css';
import { createApp, startLoop } from './app.js';
import { installRecordMode } from './record/index.js';

const app = createApp();

if (new URLSearchParams(location.search).has('record')) installRecordMode(app);
else startLoop(app);
