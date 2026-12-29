// `node render.mjs` plays every part, a few at a time, mixes them and writes the files to out/.
// `node render.mjs mix` keeps the parts from last time, which is quicker when only the mix has changed.
// `node render.mjs lead bass` plays those parts again, and then mixes.
import {mkdirSync} from 'node:fs';
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {fileURLToPath} from 'node:url';
import {have, save} from './stems.mjs';

if (!isMainThread && workerData?.part) {
  const {play} = await import('./instruments.mjs'), from = performance.now();
  save(workerData.part, play(workerData.part));
  parentPort.postMessage(`${workerData.part} ${((performance.now() - from) / 1000).toFixed(1)}s`);
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const {PLAYERS} = await import('./instruments.mjs'), wanted = process.argv.slice(2);
  mkdirSync(new URL('./out/', import.meta.url), {recursive: true});
  const queue = PLAYERS.filter(name => !wanted.length || wanted.includes(name) || !have(name));
  await Promise.all(Array.from({length: 7}, async () => {
    for (let part; (part = queue.shift());) await new Promise((done, fail) => { const w = new Worker(new URL(import.meta.url), {workerData: {part}}); w.on('message', m => console.log(m)); w.on('error', fail); w.on('exit', done); });
  }));
  const {mix} = await import('./mix.mjs');
  await mix();
}
