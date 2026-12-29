// 음성 인식: Whisper large-v3-turbo 를 이 컴퓨터에서 직접 돌린다.
import { collapseRepeats } from './repeats.js';
import path from 'node:path';
import sherpa from 'sherpa-onnx-node';
import { normalize, resample16k } from './audio.js';
import { LANGS } from './languages.js';
import { Vad } from './vad.js';

// Whisper 가 잡음을 들었을 때 지어내는 것으로 잘 알려진 자막 문구
const GHOST = /^(시청해\s?주셔서 감사합니다|구독과 좋아요.*|MBC 뉴스.*|ご視聴ありがとうございました|字幕.*|请不吝点赞.*|Субтитры.*|Продолжение следует.*|Sous-titres.*|Untertitel.*|Subtítulos.*|Thanks? (you )?for watching)[.!。…]*$/i;
const MIN_SECONDS = 0.3;
const PAD = 0.3 * 16000;

export class Stt {
  constructor(dir, vadModel, speakerModel, threads) {
    this.speaker = new sherpa.SpeakerEmbeddingExtractor({ model: speakerModel, numThreads: 1 });
    this.vad = new Vad(vadModel, { silence: 0.5, maxSpeech: 60 });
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

  // 소리를 키우고, 사람 목소리가 있는 부분만 앞뒤 여유를 두고 잘라 낸다. 목소리가 없으면 null
  #speech(audio) {
    const x = normalize(resample16k(audio));
    this.vad.reset();
    const parts = [...this.vad.push(x), ...this.vad.flush()];
    if (!parts.length) return null;
    const from = Math.max(0, parts[0].start - PAD); const to = Math.min(x.length, parts.at(-1).end + PAD);
    const out = new Float32Array(to - from + 16000 * 0.5); // 끝에 침묵을 붙여야 Whisper 가 말이 끝난 것을 안다
    out.set(x.subarray(from, to));
    return out;
  }

  async #run(audio, lang) {
    if (audio.samples.length / audio.sampleRate < MIN_SECONDS) return { text: '', lang };
    const samples = this.#speech(audio);
    if (!samples) return { text: '', lang };
    let r = await this.#decode(samples, 16000, lang);
    // 지원하지 않는 언어로 잘못 알아들으면 영어로 다시 듣는다
    if (!lang && !LANGS[r.lang]) r = await this.#decode(samples, 16000, 'en');
    const text = collapseRepeats(r.text.trim());
    return { text: GHOST.test(text) || !/[\p{L}\p{N}]/u.test(text) ? '' : text, lang: lang || r.lang, seconds: samples.length / 16000, voice: this.#voice(samples) };
  }

  // 목소리 특징. 1초도 안 되는 말은 믿을 수 없어 재지 않는다.
  #voice(samples) {
    const speech = samples.subarray(0, samples.length - 16000 * 0.5);
    if (speech.length < 16000 * 1.2) return null; // 앞뒤 여유 0.6초 포함
    const s = this.speaker.createStream();
    s.acceptWaveform({ samples: speech, sampleRate: 16000 });
    s.inputFinished();
    return Array.from(this.speaker.compute(s));
  }

  async #decode(samples, sampleRate, lang) {
    if (lang !== this.language) { this.rec.setConfig(this.config(lang)); this.language = lang; }
    const s = this.rec.createStream();
    s.setOption('max_tokens_per_second', '12'); // 기본값(6)은 짧고 빠른 말의 끝을 자른다
    s.acceptWaveform({ samples, sampleRate });
    await this.rec.decodeAsync(s);
    const { text, lang: found } = this.rec.getResult(s);
    return { text, lang: found || lang };
  }
}
