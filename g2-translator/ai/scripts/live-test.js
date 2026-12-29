// 켜져 있는 서버에 WAV 를 마이크처럼 실시간으로 흘려보내는 시험.
// AI_TOKEN=.. node scripts/live-test.js ws://127.0.0.1:8787/live 상대방.wav [내한국어.wav]
import fs from 'node:fs';
import WebSocket from 'ws';
import { decodeAudio, resample16k } from '../engine/audio.js';

const [url, them, me] = process.argv.slice(2);
const ws = new WebSocket(url);
const t0 = Date.now();
let lastPartial = 0;
const waiting = new Map();
const until = (type, ms = 40000) => new Promise((res, rej) => { waiting.set(type, res); setTimeout(() => rej(new Error(`${type} 가 오지 않음`)), ms).unref(); });
ws.on('message', (d) => {
  const m = JSON.parse(d);
  if (m.type !== 'hearing' || !lastPartial || Date.now() - lastPartial > 400) console.log(`${((Date.now() - t0) / 1000).toFixed(1)}초`, JSON.stringify(m));
  if (m.type === 'hearing') lastPartial = Date.now();
  waiting.get(m.type)?.(m); waiting.delete(m.type);
});
let queue = [];
const speak = (file) => {
  const x = resample16k(decodeAudio(fs.readFileSync(file)));
  for (let i = 0; i < x.length; i += 1600) { const b = Buffer.alloc(3200); x.subarray(i, i + 1600).forEach((v, k) => b.writeInt16LE(Math.round(v * 32767), k * 2)); queue.push(b); }
};
await new Promise((r) => ws.on('open', r));
ws.send(JSON.stringify({ type: 'auth', token: process.env.AI_TOKEN }));
await until('ready');
const mic = setInterval(() => ws.send(queue.shift() ?? Buffer.alloc(3200)), 100); // 말이 없을 때는 침묵이 흐른다
speak(them);
const { replies } = await until('replies');
ws.send(JSON.stringify({ type: 'choose', ko: replies[0].ko }));
await until('answer');
if (me) { ws.send(JSON.stringify({ type: 'say_start' })); await until('recording'); speak(me); await until('answer'); }
clearInterval(mic); ws.close();
