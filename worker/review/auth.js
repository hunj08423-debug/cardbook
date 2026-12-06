// 운영자 로그인: 비밀번호는 Cloudflare 비밀값 ADMIN_PASSWORD에만 있어요.
// 로그인하면 14일 동안 쓰는 쿠키를 주는데, 비밀번호를 바꾸면 그 쿠키는 모두 쓸 수 없게 돼요.
const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const COOKIE = 'rv_admin';
const DAYS = 14;

async function hmacHex(keyText, msg) {
  const k = await crypto.subtle.importKey('raw', enc.encode(keyText), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}

export async function sha256hex(t) {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(String(t))));
}

// 걸리는 시간으로 비밀을 짐작하지 못하게, 끝까지 다 견주어요.
export function sameText(a, b) {
  if (a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

const keyOf = env => 'rv-session-v1|' + env.ADMIN_PASSWORD;

export async function makeCookie(env) {
  const exp = Date.now() + DAYS * 86400e3;
  const sig = await hmacHex(keyOf(env), String(exp));
  return `${COOKIE}=${exp}.${sig}; Path=/api/review/; HttpOnly; Secure; SameSite=Strict; Max-Age=${DAYS * 86400}`;
}

export const clearCookie = () => `${COOKIE}=; Path=/api/review/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export async function isAdmin(request, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)rv_admin=(\d+)\.([0-9a-f]{64})/);
  if (!m || Number(m[1]) < Date.now()) return false;
  return sameText(m[2], await hmacHex(keyOf(env), m[1]));
}
