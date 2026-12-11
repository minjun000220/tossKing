import { useState } from 'react';
import { Link } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import CompareView from '../components/CompareView.jsx';
import InstallApp from '../components/InstallApp.jsx';
import { startCapture, voiceOK as srSupported, speak, releaseMic } from '../lib/speech.js';
import { compare, mistakesOf } from '../lib/compare.js';

// 비회원 시작 페이지: 학습 자료는 보여 주지 않고, 기능 소개 + 발음 체크 맛보기 한 문장만
const DEMO = 'Thank you for calling the Riverside Library. Our reading room is closed for repairs this Thursday.';

function Demo() {
  const [state, setState] = useState('idle');
  const [live, setLive] = useState('');
  const [cap, setCap] = useState(null);
  const [res, setRes] = useState(null);
  const start = async () => {
    setRes(null); setLive('');
    try {
      const c = await startCapture();
      c.onUpdate = setLive;
      setCap(c); setState('rec');
    } catch { alert('마이크 권한을 허용해 주세요.'); }
  };
  const stop = async () => {
    const r = await cap.stop();
    releaseMic();
    const cmp = compare(DEMO, r.transcript);
    setRes({ cmp: { words: cmp.words.map((w) => ({ t: w.text, s: w.state, h: w.heard.join(' ') })) }, mistakes: mistakesOf(cmp), score: cmp.score });
    setState('idle');
  };
  return (
    <div className="card demo">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h3>🎙️ 발음 체크 맛보기</h3>
        <button className="btn ghost sm" onClick={() => speak(DEMO)}>🔊 모범 낭독</button>
      </div>
      <div className="read-text">{DEMO}</div>
      {!srSupported && <p className="warn small">이 브라우저는 음성 인식을 지원하지 않아요. 크롬(Chrome)에서 열어 주세요.</p>}
      {state === 'rec' && <div className="live">{live || '읽어 주세요…'}</div>}
      <div className="row">
        {state === 'idle'
          ? <button className="btn primary" onClick={start} disabled={!srSupported}>읽기 시작</button>
          : <button className="btn primary" onClick={stop}>다 읽었어요 ■</button>}
      </div>
      {res && (
        <>
          <b>발음 정확도 {res.score}%</b>
          <CompareView cmp={res.cmp} mistakes={res.mistakes} />
        </>
      )}
    </div>
  );
}

export default function Landing() {
  return (
    <div className="landing">
      <header className="l-top">
        <Logo size={32} />
        <div className="row">
          <InstallApp className="btn soft sm install-btn" />
          <Link className="btn ghost sm" to="/login">로그인</Link>
          <Link className="btn primary sm" to="/signup">회원가입</Link>
        </div>
      </header>

      <section className="l-hero">
        <h1>토익 스피킹,<br /><em>말하고 바로 채점</em>받으세요.</h1>
        <p>강사가 진도에 맞춰 공개하는 모의고사와 파트별 연습. 답변마다 실제 시험 기준(Q1~10 3점, Q11 5점 만점)으로 채점하고 예상 점수와 등급까지 알려 드려요.</p>
        <div className="row">
          <Link className="btn primary" to="/signup">무료로 시작하기</Link>
          <Link className="btn ghost" to="/login">이미 계정이 있어요</Link>
        </div>
        <div className="l-stats">
          <div><b>30회</b><span>난이도별 모의고사</span></div>
          <div><b>100+</b><span>파트별 연습 문제</span></div>
          <div><b>120</b><span>발음 집중 단어</span></div>
          <div><b>0~5점</b><span>문항별 채점</span></div>
        </div>
      </section>

      <section className="l-sec">
        <h2>무엇을 할 수 있나요?</h2>
        <div className="feat">
          <div><span className="ic">📝</span><h3>모의고사 30회</h3><p>기초·중급·고급 10회씩. 실제 시험과 같은 11문항, 같은 준비·답변 시간으로 진행돼요.</p></div>
          <div><span className="ic">🎯</span><h3>파트별 연습</h3><p>Part 1~5 각 20문제. 연습 모드에서는 질문을 보며, 실전 모드에서는 실제 시험처럼 Part 4 질문은 듣기로만.</p></div>
          <div><span className="ic">🔎</span><h3>Part 1 발음 자동 체크</h3><p>읽은 지문을 컴퓨터가 받아 적어, 어떤 단어를 무엇으로 들었는지 짚어 주고 교정 팁을 줘요.</p></div>
          <div><span className="ic">📊</span><h3>문항별 채점 + 예상 점수</h3><p>문항마다 0~3점(Q11은 0~5점), 소수점 한 자리로 채점하고 200점 환산 예상 점수·등급(AL, IH, IM…)을 보여 줘요.</p></div>
          <div><span className="ic">🗣️</span><h3>약점 단어 발음 연습</h3><p>R/L, F/P, TH, 강세 단어 등 10개 단원. 강사가 학생별 약점 단어를 추가해 줘요.</p></div>
          <div><span className="ic">🧩</span><h3>답안 템플릿 저장</h3><p>파트별 전략과 나만의 답변 틀을 저장하고, 연습할 때 옆에 띄워 보세요.</p></div>
          <div><span className="ic">👩‍🏫</span><h3>강사 진도 관리</h3><p>자료는 강사가 진도에 맞게 공개해요. 학생별로 따로 열어 줄 수도 있어요.</p></div>
          <div><span className="ic">🤝</span><h3>친구와 진행 상황 공유</h3><p>친구를 추가하면 서로의 예상 점수와 연습량을 보며 함께 공부할 수 있어요.</p></div>
        </div>
      </section>

      <section className="l-sec" style={{ paddingTop: 0 }}>
        <h2>이렇게 진행돼요</h2>
        <div className="steps">
          <div><h3>회원가입</h3><p>학생 또는 강사로 가입해요.</p></div>
          <div><h3>강사와 연결</h3><p>학생이 강사 아이디로 요청 → 강사가 수락.</p></div>
          <div><h3>진도별 자료 공개</h3><p>강사가 모의고사·연습·단어 단원을 열어 줘요.</p></div>
          <div><h3>말하고 채점받기</h3><p>답변 → 문항별 채점 → 예상 점수. 강사가 점수와 피드백을 보완해요.</p></div>
        </div>
      </section>

      <section className="l-sec" style={{ paddingTop: 0 }}>
        <h2>시험 구성</h2>
        <table className="ptable">
          <thead><tr><th>파트</th><th>문항</th><th>유형</th><th>준비</th><th>답변</th></tr></thead>
          <tbody>
            <tr><td>Part 1</td><td>Q1–2</td><td>지문 읽기</td><td>45초</td><td>45초</td></tr>
            <tr><td>Part 2</td><td>Q3–4</td><td>사진 묘사</td><td>45초</td><td>30초</td></tr>
            <tr><td>Part 3</td><td>Q5–7</td><td>듣고 질문에 답하기</td><td>3초</td><td>15·15·30초</td></tr>
            <tr><td>Part 4</td><td>Q8–10</td><td>제공된 정보로 답하기</td><td>읽기 45초 + 3초</td><td>15·15·30초</td></tr>
            <tr><td>Part 5</td><td>Q11</td><td>의견 제시하기</td><td>45초</td><td>60초</td></tr>
          </tbody>
        </table>
      </section>

      <section className="l-sec" style={{ paddingTop: 0 }}>
        <h2>지금 바로 체험해 보세요</h2>
        <p className="muted">문장을 소리 내어 읽으면, 컴퓨터가 무엇으로 들었는지 알려 줘요. (크롬 권장)</p>
        <Demo />
      </section>

      <section className="l-cta">
        <h2>모든 자료는 회원에게만 공개됩니다</h2>
        <p>가입 후 강사와 연결하면 진도에 맞춰 자료가 열려요.</p>
        <Link className="btn primary" to="/signup">회원가입하고 시작하기</Link>
      </section>
      <footer className="l-foot">© TossKing · TOEIC is a registered trademark of ETS. 이 사이트는 ETS와 무관한 연습용 서비스입니다.</footer>
    </div>
  );
}
