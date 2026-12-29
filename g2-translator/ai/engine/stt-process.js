// 음성 인식을 별도 프로세스에서 돌린다. 언어 모델과 같은 프로세스에 두면 안 된다:
// 두 라이브러리가 같은 스레드의 CPU 행렬 연산(AMX) 설정을 서로 덮어써서 번역이 엉뚱한 말로 깨진다.
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WORKER = fileURLToPath(new URL('./stt-worker.js', import.meta.url));

export class SttProcess {
  #args; #child; #jobs = new Map(); #id = 0;

  static async start(...args) {
    const p = new SttProcess();
    p.#args = args;
    await p.#spawn();
    return p;
  }

  #spawn() {
    this.#child = new Promise((resolve, reject) => {
      const child = fork(WORKER, [JSON.stringify(this.#args)], { serialization: 'advanced' });
      child.on('message', (m) => {
        if (m.ready) { resolve(child); return; }
        const job = this.#jobs.get(m.id);
        this.#jobs.delete(m.id);
        if (m.error) job?.reject(new Error(m.error)); else job?.resolve(m.result);
      });
      child.on('error', reject);
      child.on('exit', (code) => {
        const e = new Error(`음성 인식이 꺼졌습니다 (${code})`);
        reject(e);
        for (const j of this.#jobs.values()) j.reject(e);
        this.#jobs.clear();
        this.#child = null; // 다음 말이 오면 다시 켠다
      });
    });
    this.#child.catch(() => {});
    return this.#child;
  }

  async transcribe(audio, lang = '') {
    const child = await (this.#child ?? this.#spawn());
    return new Promise((resolve, reject) => {
      const id = ++this.#id;
      this.#jobs.set(id, { resolve, reject });
      // 큰 녹음의 일부만 볼 때 전체가 넘어가지 않도록 잘라서 보낸다
      child.send({ id, audio: { samples: audio.samples.slice(), sampleRate: audio.sampleRate }, lang }, (e) => { if (e) { this.#jobs.delete(id); reject(e); } });
    });
  }
}
