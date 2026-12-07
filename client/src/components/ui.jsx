import { levelOf } from '@shared/score.js';

export const DIFF = { easy: '기초', medium: '중급', hard: '고급' };
export const PART_NAMES = { 1: '지문 읽기', 2: '사진 묘사', 3: '질문 답하기', 4: '정보 활용', 5: '의견 제시' };

export const Diff = ({ d }) => (d ? <span className={`badge d-${d}`}>{DIFF[d]}</span> : null);

export function Pts({ score, max = 3 }) {
  const s = Math.round(score ?? 0);
  return (
    <span className={`pts s${s}`} title={`${score ?? '-'} / ${max}`}>
      {Array.from({ length: max }, (_, i) => <i key={i} className={i < s ? 'on' : ''} />)}
    </span>
  );
}

export function EstimateBig({ est, label = '예상 점수' }) {
  if (!est) return null;
  const lv = levelOf(est.score);
  return (
    <div className="score-big">
      <div className="circle" style={{ '--p': (est.score / 200) * 100 }}><div>{est.score}</div></div>
      <div>
        <div className="muted small">{label} (200점 만점)</div>
        <div className="grade">{lv.grade} <span className="muted" style={{ fontSize: 15, fontWeight: 600 }}>{lv.label}</span></div>
        <div className="muted small">문항 평균 {est.avg} / 3점{est.partial ? ' · 일부 파트만 반영' : ''}</div>
      </div>
    </div>
  );
}

export const fmtDate = (s) => {
  if (!s) return '';
  const d = new Date(String(s).includes('T') ? s : `${String(s).replace(' ', 'T')}Z`);
  return isNaN(d) ? String(s).slice(0, 16) : d.toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const Loading = () => <div className="loading">불러오는 중…</div>;

export function GraderBadge({ grader }) {
  if (grader === 'ai') return <span className="badge b-ai">AI 채점</span>;
  return <span className="badge b-auto">자체 채점</span>;
}
