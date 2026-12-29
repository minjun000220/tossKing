// 음성 인식. 유럽어는 Parakeet, 한국어·중국어·일본어는 SenseVoice 가 맡는다. 둘 다 이 컴퓨터에서 돌고 0.3초쯤 걸린다.
import { collapseRepeats } from './repeats.js';
import path from 'node:path';
import sherpa from 'sherpa-onnx-node';
import { normalize, resample16k } from './audio.js';
import { guessLang } from './languages.js';
import { Vad } from './vad.js';

// Whisper 가 잡음을 들었을 때 지어내는 것으로 잘 알려진 자막 문구
const GHOST = /^(시청해\s?주셔서 감사합니다|구독과 좋아요.*|MBC 뉴스.*|ご視聴ありがとうございました|字幕.*|请不吝点赞.*|Субтитры.*|Продолжение следует.*|Sous-titres.*|Untertitel.*|Subtítulos.*|Thanks? (you )?for watching)[.!。…]*$/i;
const MIN_SECONDS = 0.3;
const PAD = 0.3 * 16000;

const SURE = -0.12; // Parakeet 의 자신감이 이보다 낮으면 다른 모델에게 다시 묻는다
const LOST = -0.45; // 이보다 낮으면 모르는 언어(한·중·일)를 들은 것이다. 시험에서 유럽어는 대부분 -0.4 위, 한국어·일본어는 -0.5 아래
const ASIAN = { ko: 'ko', ja: 'ja', zh: 'zh', yue: 'zh' };

export class Stt {
  // whisper 는 메모리가 넉넉한 컴퓨터에서만 쓰므로 없을 수 있다
  constructor({ parakeet, sense, whisper, vad, speaker }, threads) {
    this.speaker = new sherpa.SpeakerEmbeddingExtractor({ model: speaker, numThreads: 1 });
    this.vad = new Vad(vad, { silence: 0.5, maxSpeech: 60 });
    const make = (modelConfig) => { const config = { featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig: { ...modelConfig, numThreads: threads, provider: 'cpu' } }; return { rec: new sherpa.OfflineRecognizer(config), config }; };
    const p = (n) => path.join(parakeet, n);
    this.european = make({ transducer: { encoder: p('encoder.int8.onnx'), decoder: p('decoder.int8.onnx'), joiner: p('joiner.int8.onnx') }, tokens: p('tokens.txt'), modelType: 'nemo_transducer' });
    this.asian = make({ senseVoice: { model: path.join(sense, 'model.int8.onnx'), language: '', useInverseTextNormalization: 1 }, tokens: path.join(sense, 'tokens.txt') });
    const w = (n) => path.join(whisper, `turbo-${n}`);
    this.whisper = whisper ? make({ whisper: { encoder: w('encoder.int8.onnx'), decoder: w('decoder.int8.onnx'), language: '', task: 'transcribe' }, tokens: w('tokens.txt') }) : null;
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
    const r = await this.#recognize(samples, lang);
    let text = collapseRepeats(r.text.trim());
    if (/^(ja|zh)$/.test(lang || r.lang)) text = text.replace(/(?<=[\u3000-\u30ff\u4e00-\u9fff\uff00-\uffef\d])\s+(?=[\u3000-\u30ff\u4e00-\u9fff\uff00-\uffef\d])/g, '');
    return { text: GHOST.test(text) || !/[\p{L}\p{N}]/u.test(text) ? '' : text, lang: lang || r.lang, loose: !!r.loose, seconds: samples.length / 16000, voice: this.#voice(samples) };
  }

  async #recognize(samples, lang) {
    if (lang === 'ko' && this.whisper) return this.#decode(this.whisper, samples, 'ko');
    if (ASIAN[lang]) return { ...await this.#decode(this.asian, samples, lang), loose: lang === 'ko' };
    const eu = await this.#decode(this.european, samples);
    if (eu.sure >= SURE) return { text: eu.text, lang: lang || guessLang(eu.text) };
    const as = await this.#decode(this.asian, samples, lang === 'en' ? 'en' : '');
    if (!lang && ASIAN[as.lang] && eu.sure < LOST) return { text: as.text, lang: ASIAN[as.lang], loose: as.lang === 'ko' }; // loose: 띄어쓰기를 믿을 수 없다
    const l = lang || (eu.text ? guessLang(eu.text) : 'en');
    // 자신 없는 영어는 SenseVoice 가 더 잘 맞았고, 다른 유럽어는 Whisper 가 있으면 다시 묻는다
    if (l === 'en') return { text: as.lang === 'en' && as.text ? as.text : eu.text, lang: l };
    return this.whisper ? { ...await this.#decode(this.whisper, samples, l), lang: l } : { text: eu.text, lang: l };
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

  async #decode(m, samples, language = '') {
    const kind = m.config.modelConfig.whisper || m.config.modelConfig.senseVoice;
    if (kind && kind.language !== language) { kind.language = language; m.rec.setConfig(m.config); }
    const s = m.rec.createStream();
    if (m === this.whisper) s.setOption('max_tokens_per_second', '12'); // 기본값(6)은 짧고 빠른 말의 끝을 자른다
    s.acceptWaveform({ samples, sampleRate: 16000 });
    await m.rec.decodeAsync(s);
    const { text, lang = '', ys_log_probs: p = [] } = m.rec.getResult(s);
    return { text, lang: lang.replace(/[<|>]/g, ''), sure: p.length ? p.reduce((a, b) => a + b, 0) / p.length : -9 };
  }
}
