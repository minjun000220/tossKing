import { useState } from 'react';
import { api } from '../lib/api.js';

// 사진 대신 이모지로 장면을 구성한다. 강사가 실제 사진 URL을 지정하면 그 사진을 보여 준다.
const BG = {
  office: ['#e7f5ff', '#d0ebff', '#c5d3e8'], cafe: ['#fff4e6', '#ffe8cc', '#d9b38c'], park: ['#e3fafc', '#c5f6fa', '#8ce99a'],
  street: ['#e9ecef', '#dee2e6', '#adb5bd'], kitchen: ['#fff9db', '#fff3bf', '#e9d8a6'], store: ['#f8f0fc', '#f3d9fa', '#dee2e6'],
  airport: ['#e7f5ff', '#a5d8ff', '#ced4da'], classroom: ['#f4fce3', '#e9fac8', '#d8c3a5'], beach: ['#e3fafc', '#99e9f2', '#ffe8a3'],
  meeting: ['#edf2ff', '#dbe4ff', '#c5cbe0'], library: ['#fff4e6', '#ffd8a8', '#c9a27e'], market: ['#fff9db', '#ffec99', '#d8c3a5'],
  station: ['#f1f3f5', '#dee2e6', '#adb5bd'], hospital: ['#f8f9fa', '#e3fafc', '#dee2e6'], warehouse: ['#f1f3f5', '#e9ecef', '#ced4da'],
  restaurant: ['#fff0f6', '#ffdeeb', '#d6a77a'], gym: ['#f3f0ff', '#e5dbff', '#ced4da'], construction: ['#fff9db', '#ffe066', '#c9a27e'],
  home: ['#fff4e6', '#ffe8cc', '#e6ccb2'], garden: ['#ebfbee', '#d3f9d8', '#8ce99a'], lab: ['#e3fafc', '#c5f6fa', '#dee2e6'],
  harbor: ['#e7f5ff', '#74c0fc', '#a5d8ff'],
};
// 그룹 수별 배치 (x%, y%, 크기 배율)
const SLOTS = {
  1: [[50, 58, 1.6]], 2: [[34, 60, 1.4], [68, 60, 1.2]], 3: [[50, 60, 1.4], [20, 52, 1], [80, 52, 1]],
  4: [[42, 62, 1.35], [72, 60, 1.1], [16, 46, 0.95], [86, 34, 0.85]],
  5: [[45, 64, 1.3], [74, 62, 1.05], [18, 58, 1], [30, 28, 0.8], [82, 28, 0.8]],
  6: [[42, 66, 1.25], [70, 64, 1.05], [16, 60, 0.95], [88, 58, 0.85], [28, 26, 0.8], [66, 26, 0.8]],
  7: [[44, 68, 1.2], [70, 66, 1], [18, 64, 0.95], [90, 62, 0.8], [24, 26, 0.75], [52, 24, 0.75], [80, 26, 0.75]],
  8: [[42, 70, 1.15], [66, 68, 1], [16, 66, 0.9], [88, 64, 0.8], [20, 28, 0.7], [42, 22, 0.7], [62, 26, 0.7], [84, 24, 0.7]],
};

export default function PictureScene({ q, editable, onChange }) {
  const [busy, setBusy] = useState(false);
  const groups = (q.scene || '').split(/\s+/).filter(Boolean);
  const slots = SLOTS[Math.min(groups.length, 8)] || SLOTS[8];
  const [sky, sky2, ground] = BG[q.setting] || BG.office;

  const edit = async () => {
    const url = prompt('실제 사진 이미지 주소(URL)를 입력하세요. 비우면 기본 그림으로 돌아갑니다.', q.image || '');
    if (url === null) return;
    setBusy(true);
    try {
      await api.put('/api/overrides', { key: q.key, url: url.trim() });
      onChange?.(url.trim() || null);
    } catch (e) { alert(e.message); } finally { setBusy(false); }
  };

  return (
    <div>
      <div className="scene" style={{ background: `linear-gradient(${sky}, ${sky2})` }}>
        {q.image ? <img src={q.image} alt="문제 사진" /> : (
          <>
            <div className="ground" style={{ background: ground }} />
            {groups.slice(0, 8).map((g, i) => (
              <span key={i} className="g" style={{ left: `${slots[i][0]}%`, top: `${slots[i][1]}%`, fontSize: `clamp(26px, ${slots[i][2] * 6.2}vw, ${slots[i][2] * 64}px)` }}>{g}</span>
            ))}
          </>
        )}
      </div>
      {editable && q.key && (
        <div className="row" style={{ marginTop: 8 }}>
          <button className="btn ghost xs" onClick={edit} disabled={busy}>📷 실제 사진으로 바꾸기 (강사)</button>
          {q.image && <span className="muted small">강사가 지정한 사진</span>}
        </div>
      )}
    </div>
  );
}
