// 연습 자료/모의고사를 "문항 목록"으로 바꾼다. (서버 AI 채점과 클라이언트 세션이 같이 씀)
export function toQuestions(item) {
  if (!item) return [];
  if (item.questions && item.n) return item.questions; // 모의고사
  const p = item.part;
  if (p === 1) return [{ no: 1, part: 1, prep: 45, speak: 45, text: item.text, title: item.title }];
  if (p === 2) return [{ no: 1, part: 2, prep: 45, speak: 30, scene: item.scene, setting: item.setting, description: item.description, sample: item.sample, image: item.image, photo: item.photo, credit: item.credit, key: item.key }];
  if (p === 3) return item.questions.map((q, k) => ({ no: k + 1, part: 3, prep: 3, speak: k === 2 ? 30 : 15, intro: item.intro, question: q, sample: item.samples?.[k] }));
  if (p === 4) {
    const info = { title: item.title, sub: item.sub, head: item.head, rows: item.rows, foot: item.foot };
    return item.questions.map((q, k) => ({ no: k + 1, part: 4, prep: 3, speak: k === 2 ? 30 : 15, info, caller: item.caller, question: q, sample: item.samples?.[k] }));
  }
  if (p === 5) return [{ no: 1, part: 5, prep: 45, speak: 60, question: item.question, sample: item.sample }];
  return [];
}
