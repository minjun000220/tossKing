// 언어 모델: Gemma 4 를 이 컴퓨터에서 직접 돌린다. 급한 일(내 답변)이 덜 급한 일(미리 준비)을 밀어낸다.
import { getLlama, LlamaChatSession } from 'node-llama-cpp';

export const PRIORITY = { reply: 3, translate: 2, suggest: 1, prepare: 0 };

export class Scheduler {
  #jobs = []; #running = null;

  // fn(signal) 을 순서대로 실행. 더 급한 일이 오면 실행 중인 일을 멈췄다가 나중에 처음부터 다시 한다.
  run(priority, fn, signal) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) { reject(signal.reason); return; }
      const job = { priority, fn, signal, resolve, reject };
      signal?.addEventListener('abort', () => {
        this.#jobs = this.#jobs.filter((j) => j !== job);
        if (this.#running?.job === job) this.#running.ctrl.abort(signal.reason);
        reject(signal.reason);
      }, { once: true });
      this.#jobs.push(job);
      if (this.#running && this.#running.job.priority < priority) {
        this.#running.preempted = true;
        this.#running.ctrl.abort(new Error('preempted'));
      }
      this.#next();
    });
  }

  async #next() {
    if (this.#running || !this.#jobs.length) return;
    const top = Math.max(...this.#jobs.map((j) => j.priority));
    const job = this.#jobs.splice(this.#jobs.findIndex((j) => j.priority === top), 1)[0];
    const cur = { job, ctrl: new AbortController(), preempted: false };
    this.#running = cur;
    try {
      job.resolve(await job.fn(cur.ctrl.signal));
    } catch (e) {
      if (cur.preempted && !job.signal?.aborted) this.#jobs.unshift(job);
      else job.reject(e);
    } finally {
      this.#running = null;
      this.#next();
    }
  }
}

export class Llm {
  static async load(modelPath, { threads, gpu } = {}) {
    const llm = new Llm();
    llm.llama = await getLlama({ gpu: gpu === false ? false : 'auto', logLevel: 'error' });
    llm.model = await llm.llama.loadModel({ modelPath });
    // swaFullCache 가 없으면 지시문을 재사용할 때 앞부분 기억이 깨져 몇 번 뒤부터 엉뚱한 말을 지어낸다
    llm.context = await llm.model.createContext({ contextSize: 2048, sequences: 3, swaFullCache: true, ...(threads ? { threads } : {}) });
    llm.sequences = {};
    llm.grammars = new Map();
    llm.scheduler = new Scheduler();
    return llm;
  }

  get device() { return this.llama.gpu || 'cpu'; }

  // system 이 같은 작업(task)은 같은 자리를 써서, 지시문을 다시 읽지 않고 바로 시작한다
  async json(task, { system, prompt, schema, priority, signal, maxTokens = 200, temperature = 0 }) {
    const key = JSON.stringify(schema);
    if (!this.grammars.has(key)) this.grammars.set(key, await this.llama.createGrammarForJsonSchema(schema));
    const grammar = this.grammars.get(key);
    return this.scheduler.run(priority, async (sig) => {
      this.sequences[task] ??= this.context.getSequence();
      const session = new LlamaChatSession({ contextSequence: this.sequences[task], systemPrompt: system, autoDisposeSequence: false });
      try {
        const out = await session.prompt(prompt, { grammar, temperature, maxTokens, signal: sig });
        return grammar.parse(out);
      } finally { session.dispose(); }
    }, signal);
  }
}
