import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.AI_MODELS || path.join(path.dirname(fileURLToPath(import.meta.url)), '../models');

// 언어 모델은 두 가지. 기본은 e4b, 컴퓨터가 느리면 AI_SIZE=small.
const LLM = {
  normal: { file: 'gemma4-e4b.gguf', size: 5101713536, digest: 'ae2cc9698814895d6e67f4fb5cca1ad37ac58643021b6eb76e5c6eb51d43932f' },
  small: { file: 'gemma4-e2b.gguf', size: 3106738272, digest: '740185b21d22ceb83a11c3aa62ad5842ef32c70f6096d756bbee85a1e4ec34b8' },
};
export const WHISPER = {
  dir: 'sherpa-onnx-whisper-turbo', size: 563790207, digest: 'b11acbbcd660b44a8e0df33724feb5aaa709cf65668f2823d59f656312544f22',
  url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-turbo.tar.bz2',
};
export const VAD = {
  file: 'silero_vad.onnx', size: 643854, digest: '9e2449e1087496d8d4caba907f23e0bd3f78d91fa552479bb9c23ac09cbb1fd6',
  url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx',
};
export const SPEAKER = {
  file: '3dspeaker_speech_campplus_sv_zh_en_16k-common_advanced.onnx', size: 28281165, digest: '53cab20ba8f2eb2f6e2d89ecc18e88ef3222169b61b4419cbc13666744a4574b',
  url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-recongition-models/3dspeaker_speech_campplus_sv_zh_en_16k-common_advanced.onnx',
};
export const root = ROOT;
export const llmSpec = () => {
  const s = LLM[process.env.AI_SIZE || 'normal'];
  if (!s) throw new Error('AI_SIZE 는 normal 또는 small 입니다');
  return s;
};

export function modelPaths() {
  const p = { llm: path.join(ROOT, llmSpec().file), whisper: path.join(ROOT, WHISPER.dir), vad: path.join(ROOT, VAD.file), speaker: path.join(ROOT, SPEAKER.file) };
  for (const f of Object.values(p)) if (!fs.existsSync(f)) throw new Error(`모델이 없습니다: ${f}\n먼저 npm run models 를 실행하세요.`);
  // 윈도우에서 폴더 이름(사용자 이름)이 한글이면 음성 인식이 파일을 못 여는 일이 있어 짧은 상대 경로로 넘긴다
  return Object.fromEntries(Object.entries(p).map(([k, f]) => [k, path.relative(process.cwd(), f) || f]));
}
