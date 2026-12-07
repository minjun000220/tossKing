// Built-in strategy + answer templates for each part
export const PARTS = {
  1: { name: 'Part 1 · 지문 읽기', short: '지문 읽기', q: 'Q1–2', prep: 45, speak: 45, desc: 'Read a text aloud' },
  2: { name: 'Part 2 · 사진 묘사', short: '사진 묘사', q: 'Q3–4', prep: 45, speak: 30, desc: 'Describe a picture' },
  3: { name: 'Part 3 · 듣고 질문에 답하기', short: '질문 답하기', q: 'Q5–7', prep: 3, speak: [15, 15, 30], desc: 'Respond to questions' },
  4: { name: 'Part 4 · 제공된 정보로 답하기', short: '정보 활용', q: 'Q8–10', prep: 3, speak: [15, 15, 30], read: 45, desc: 'Respond using information provided' },
  5: { name: 'Part 5 · 의견 제시하기', short: '의견 제시', q: 'Q11', prep: 45, speak: 60, desc: 'Express an opinion' },
};

export const strategies = {
  1: {
    tips: [
      '준비 45초 동안 소리 내어 한 번 읽어 보세요. 어려운 단어·고유명사를 먼저 체크합니다.',
      '나열(A, B, and C)은 A↗ B↗ and C↘ 억양으로 읽습니다.',
      '쉼표·마침표에서 짧게 끊고, 의미 단위(chunk)로 끊어 읽습니다.',
      '내용어(명사·동사·형용사)는 강하게, 기능어(a, the, to)는 약하게.',
      '틀린 단어는 다시 읽어도 감점이 크지 않습니다. 멈추지 말고 이어가세요.',
      '끝자음(-s, -ed, -t)을 빠뜨리지 마세요. 자동 발음 체크에서 가장 많이 걸립니다.',
    ],
    template: '[체크리스트]\n□ 고유명사 / 숫자 미리 읽기\n□ 나열 억양 ↗ ↗ ↘\n□ 의문문 끝 억양 확인\n□ 끊어 읽기 표시: / \n\n[내가 자주 틀리는 단어]\n- \n',
  },
  2: {
    tips: [
      '첫 문장: 장소 + 전체 상황 (This picture was taken in/at ~).',
      '가장 눈에 띄는 사람/사물 → 주변 → 배경 순서로 묘사합니다.',
      '사람: 현재진행형 (is ~ing), 외모·옷차림 1개 추가.',
      '위치 표현: In the middle / On the left / In the background / Next to ~.',
      '마지막: 느낌이나 추측 (It seems like ~ / Overall, it looks ~).',
      '30초에 5~6문장이면 충분합니다. 완벽한 문장보다 끊기지 않는 것이 중요.',
    ],
    template: 'This picture was taken [장소].\nThe first thing I see is [주요 인물/사물].\nHe/She is [동작 ~ing] and wearing [옷].\nOn the left/right, there is/are [사물/사람].\nIn the background, I can see [배경].\nOverall, it seems like [분위기/추측].',
  },
  3: {
    tips: [
      'Q5·Q6(15초): 질문의 단어를 그대로 활용해 두 문장으로 바로 답합니다.',
      'Q7(30초): 의견 → 이유 1 → 이유 2(또는 예시) → 마무리.',
      '질문이 두 개(How often / where)면 둘 다 답해야 3점입니다.',
      '경험이 없어도 지어내도 됩니다. 자연스럽게 말하는 것이 핵심.',
      '준비 시간이 3초뿐이니, 자주 쓰는 첫 문장 패턴을 외워 두세요.',
    ],
    template: '[Q5/Q6 – 15초]\n(질문 반복) I [빈도/장소/시간] ~. + (부연) Because / Usually ~.\n\n[Q7 – 30초]\nI prefer/think [의견].\nFirst, [이유 1].\nSecond, [이유 2].\nFor example, [짧은 경험].\nThat\'s why [의견 반복].',
  },
  4: {
    tips: [
      '읽는 시간 45초: 제목·날짜·장소·가격 → 표의 시간·이름 순서로 훑습니다.',
      'Q8: 날짜/시간/장소처럼 기본 정보 두 가지. 완전한 문장으로!',
      'Q9: 잘못된 정보 정정 → "I\'m sorry, but that\'s not correct. Actually, ~."',
      'Q10: 조건에 맞는 항목 2개 이상을 모두 설명. "There are two ~. First, ~. Second, ~."',
      '시간은 at, 날짜는 on, 장소는 in/at. 전치사 실수를 줄이세요.',
      'Q10 질문은 두 번 들려줍니다. 첫 번째에 키워드를 잡으세요.',
    ],
    template: '[Q8] The [event] will be held on [date] at [place], and it starts at [time].\n[Q9] I\'m sorry, but you have the wrong information. [Item] is actually [정정]. \n[Q10] There are [two] [sessions] about [조건].\nFirst, at [time], [person] will [activity].\nSecond, at [time], ~.\nI hope this helps.',
  },
  5: {
    tips: [
      '첫 문장에서 입장을 분명히: I agree / I disagree / I prefer ~.',
      '이유 2개 + 구체적 예시 1개가 60초에 가장 안정적인 구조입니다.',
      '예시는 개인 경험(친구, 회사, 학교)으로 구체적으로.',
      '준비 45초: 키워드만 메모하고 문장을 쓰려고 하지 마세요.',
      '마지막에 입장을 다시 한번 말하면 완결성이 좋아집니다.',
      '시간이 남으면 예시를 늘리고, 부족하면 마무리 문장을 바로 말하세요.',
    ],
    template: 'I [agree/disagree] that [주제] for two reasons.\nFirst, [이유 1]. (부연 1문장)\nSecond, [이유 2]. (부연 1문장)\nFor example, when I was [상황], I [경험]. As a result, [결과].\nFor these reasons, I believe [입장 반복].',
  },
};
