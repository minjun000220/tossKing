export default function InfoTable({ info }) {
  if (!info) return null;
  return (
    <div className="info">
      <div className="ihead">
        <h3>{info.title}</h3>
        {(info.sub || []).map((s, i) => <p key={i}>{s}</p>)}
      </div>
      <table>
        <thead><tr>{(info.head || []).map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{(info.rows || []).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
      </table>
      {info.foot && <div className="ifoot">※ {info.foot}</div>}
    </div>
  );
}
