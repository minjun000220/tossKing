const isIOS = typeof navigator !== 'undefined'
  && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
const isStandalone = typeof window !== 'undefined'
  && (navigator.standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches);

// 아이폰 홈 화면 앱에서만 보이는 "크롬으로 열기" 버튼
//  - googlechromes:// 주소로 이동하면 iOS가 크롬 앱을 열어 같은 페이지를 보여 준다.
//  - 크롬이 없으면 아무 일도 안 일어나므로 잠시 뒤 안내를 띄운다.
export default function OpenInChrome({ className = 'btn soft sm' }) {
  if (!isIOS || !isStandalone) return null;
  const open = () => {
    const { host, pathname, search, hash } = window.location;
    const scheme = window.location.protocol === 'http:' ? 'googlechrome' : 'googlechromes';
    let left = false;
    const onHide = () => { left = true; };
    document.addEventListener('visibilitychange', onHide, { once: true });
    window.location.href = `${scheme}://${host}${pathname}${search}${hash}`;
    setTimeout(() => {
      document.removeEventListener('visibilitychange', onHide);
      if (!left && document.visibilityState === 'visible') alert('크롬 앱이 설치되어 있지 않은 것 같아요. App Store에서 Chrome을 설치해 주세요.');
    }, 1800);
  };
  return <button type="button" className={className} onClick={open} title="크롬에서 열기">🌐 크롬으로 열기</button>;
}
