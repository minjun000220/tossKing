import { Link, useParams } from 'react-router-dom';
import { useData } from '../lib/useData.js';
import ProgressView from '../components/ProgressView.jsx';
import { Loading } from '../components/ui.jsx';

export default function ProgressPage() {
  const { id } = useParams();
  const { data, error } = useData(`/api/progress/${id}`);
  if (error) return <div className="page"><p className="error">{error.message}</p></div>;
  if (!data) return <Loading />;
  return (
    <div className="page">
      <Link className="back" to="/friends">← 친구</Link>
      <div className="page-head"><div><h1>{data.user.name}님의 진행 상황</h1><p className="muted">@{data.user.username}</p></div></div>
      <ProgressView p={data} linkAttempts={data.level !== 'friend'} />
    </div>
  );
}
