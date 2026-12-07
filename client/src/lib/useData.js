import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

// GET 요청 결과를 상태로 들고 있는 간단한 훅
export function useData(url) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const load = useCallback(() => {
    if (!url) return Promise.resolve();
    return api.get(url).then((d) => { setData(d); setError(null); }).catch((e) => setError(e));
  }, [url]);
  useEffect(() => { setData(null); load(); }, [load]);
  return { data, error, reload: load, setData };
}
