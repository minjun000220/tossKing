// 접속 암호 없이 쓸 때는 이 컴퓨터에서 연 우리 화면만 허용한다.
// 다른 웹사이트가 몰래 부르는 것(Origin 이 다름)과 주소를 속이는 것(Host 가 localhost 가 아님)을 모두 막는다.
export function sameLocal(req) {
  const host = req.headers.host || '';
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return false;
  return !req.headers.origin || req.headers.origin === `http://${host}`;
}
