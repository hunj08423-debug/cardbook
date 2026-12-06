// 검수 서버 여기저기서 쓰는 작은 도구들

// 사람에게 보여 줄 말과 함께 멈출 때 써요. 이 말은 화면에 그대로 나가요.
export class Stop extends Error {
  constructor(message, status = 400, code = '') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function json(obj, status = 200, headers = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
      ...headers
    }
  });
}

export const nowIso = () => new Date().toISOString();

// 한국 날짜(예: 2026-12-06)
export function kstDate(d = new Date()) {
  return new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
}

// 받은 글을 정리해요: 보이지 않는 제어 글자를 빼고, 앞뒤 빈칸을 지우고, 길이를 잘라요.
export function clip(v, n) {
  if (v == null) return '';
  return String(v)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .slice(0, n);
}

// 카드 문장처럼 한 줄이어야 하는 글
export function oneLine(v, n) {
  return clip(v, n).replace(/\s*\n\s*/g, ' ');
}

// 링크에 쓰는 무작위 이름(헷갈리는 글자 0·o·1·l은 뺐어요)
export function randCode(n = 18) {
  const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
  const b = crypto.getRandomValues(new Uint8Array(n));
  let s = '';
  for (const x of b) s += abc[x % abc.length];
  return s;
}
