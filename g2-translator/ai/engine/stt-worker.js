// 음성 인식만 하는 별도 프로세스 (stt-process.js 가 띄운다)
import { Stt } from './stt.js';

const stt = new Stt(...JSON.parse(process.argv[2]));
process.on('message', async ({ id, audio, lang }) => {
  let out;
  try { out = { id, result: await stt.transcribe(audio, lang) }; } catch (e) { out = { id, error: e.message }; }
  if (process.connected) process.send(out);
});
process.on('disconnect', () => process.exit(0)); // 서버가 꺼지면 같이 꺼진다
process.on('SIGINT', () => {}); // Ctrl+C 는 서버가 받아 정리한다
process.send({ ready: true });
