// 음성 인식: Whisper large-v3-turbo 를 이 컴퓨터에서 직접 돌린다.
import path from 'node:path';
import sherpa from 'sherpa-onnx-node';
import { rms } from './audio.js';
import { LANGS } from './languages.js';

// Whisper 가 잡음을 들었을 때 지어내는 것으로 잘 알려진 자막 문구
const GHOST = /^(시청해\s?주셔서 감사합니다|구독과 좋아요.*|MBC 뉴스.*|ご視聴ありがとうございました|字幕.*|请不吝点赞.*|Субтитры.*|Продолжение следует.*|Sous-titres.*|Untertitel.*|Subtítulos.*|Thanks? (you )?for watching)[.!。…]*$/i;
const MIN_SECONDS = 0.3;
const MIN_RMS = 0.003;

export class Stt {
  constructor(dir, threads) {
    const f = (n) => path.join(dir, `turbo-${n}`);
    this.config = (language) => ({
      featConfig: { sampleRate: 16000, featureDim: 80 },
      modelConfig: {
        whisper: { encoder: f('encoder.int8.onnx'), decoder: f('decoder.int8.onnx'), language, task: 'transcribe' },
        tokens: f('tokens.txt'), numThreads: threads, provider: 'cpu',
      },
    });
    this.language = '';
    this.rec = new sherpa.OfflineRecognizer(this.config(''));
    this.queue = Promise.resolve();
  }

  // lang 을 비우면 언어를 스스로 알아낸다. 결과: { text, lang } (말이 없으면 text = '')
  transcribe(audio, lang = '') {
    const job = this.queue.then(() => this.#run(audio, lang));
    this.queue = job.catch(() => {});
    return job;
  }

  async #run({ samples, sampleRate }, lang) {
    if (samples.length / sampleRate < MIN_SECONDS || rms(samples) < MIN_RMS) return { text: '', lang };
    let r = await this.#decode(samples, sampleRate, lang);
    // 지원하지 않는 언어로 잘못 알아들으면 영어로 다시 듣는다
    if (!lang && !LANGS[r.lang]) r = await this.#decode(samples, sampleRate, 'en');
    const text = r.text.trim();
    return { text: GHOST.test(text) || !/[\p{L}\p{N}]/u.test(text) ? '' : text, lang: lang || r.lang };
  }

  async #decode(samples, sampleRate, lang) {
    if (lang !== this.language) { this.rec.setConfig(this.config(lang)); this.language = lang; }
    const s = this.rec.createStream();
    s.setOption('max_tokens_per_second', '25'); // 기본값(6)은 짧고 빠른 말의 끝을 자른다
    s.acceptWaveform({ samples, sampleRate });
    await this.rec.decodeAsync(s);
    const { text, lang: found } = this.rec.getResult(s);
    return { text, lang: found || lang };
  }
}
