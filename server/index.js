import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore } from './db.js';
import { createApp } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dbPath = process.env.TASKFLOW_DB || path.join(rootDir, 'data', 'tasks.db');
const distDir = path.join(rootDir, 'dist');
const port = Number(process.env.PORT) || 3001;

const store = createStore(dbPath);
const app = createApp(store, { distDir });

const server = app.listen(port, () => {
  console.log(`TaskFlow API listening on http://localhost:${port}`);
});

function shutdown() {
  server.close(() => {
    store.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
