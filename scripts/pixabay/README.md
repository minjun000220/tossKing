# Part 2 사진 교체 도구 (Pixabay)

환경 변수 `PIXABAY_KEY` 가 필요합니다. 작업 폴더(예: /tmp/px)에서 실행하세요.

1. `node search.mjs` — queries.txt 의 장면별 검색어로 후보 12장씩 받아 candidates.json, sheets/sNN.jpg(후보 미리보기) 생성
   - 한 장면만 다른 검색어로: `node search.mjs 12 "man suitcase train station"`
2. 미리보기를 보고 picks.json 작성: `{"0": 3, "1": 0, ...}` (장면 번호 → 후보 번호)
3. `node pick.mjs` — 사진을 1200x750 으로 잘라 client/public/photos/p2/ 에 저장하고 server/content/part2-photos.js 갱신
4. 고른 사진에 맞게 server/content/part2.js 의 사진 설명과 모범 답안을 고친다.

장면 번호는 part2.js 의 easy(0~26) → medium(27~53) → hard(54~79) 순서입니다.
