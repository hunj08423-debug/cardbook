// Only the bound, unlisted service can resolve a display path to an asset.
// Browser source checks deter casual embedding. They do not authenticate viewers.
const sources = new Set(['https://christculture.net','https://www.christculture.net','https://note.christculture.net','https://hunj08423-debug.github.io']);
const vary = 'Origin, Referer, Sec-Fetch-Dest, Sec-Fetch-Site';
function refused() {
  return new Response('Not found', {status:404, headers:{Vary:vary,'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
}
export async function display(request, env, url) {
  if (!env.READING || !['GET','HEAD'].includes(request.method)) return refused();
  let path;
  try { path = decodeURIComponent(url.pathname); } catch { return refused(); }
  if (/[%\\?#\0]/.test(path) || /(?:^|\/)\.{1,2}(?:\/|$)/.test(path)) return refused();
  const key = path.startsWith('/_read/') ? path.slice(7) : 'c' + path;
  if (!/^[cnv]\/[^/]/.test(key)) return refused();
  const h=request.headers;
  const origin=h.get('Origin');
  let ref='';
  try { if(h.has('Referer')) ref=new URL(h.get('Referer')).origin; } catch {return refused()}
  const dest=h.get('Sec-Fetch-Dest') || '';
  if (origin && !sources.has(origin) || ref && !sources.has(ref)) return refused();
  if (!origin && !ref && !(h.get('Sec-Fetch-Site')==='same-origin' && sources.has(url.origin))) return refused();
  if (!['image','audio','video','script','empty',''].includes(dest)) return refused();
  if (key.endsWith('.js') && dest && dest!=='script') return refused();
  const forward = new Headers();
  for(const k of ['Range','If-Range','If-None-Match','If-Modified-Since']) if(h.has(k))forward.set(k,h.get(k));
  // 성탄 휴전의 두 표지 경로는 자료실에 등록된 빌리어스 삽화를 함께 쓴다.
  const assetKey = key === 'c/img/c/sil-truce.webp' || key === 'c/deep/sil-truce/card.webp'
    ? 'c/deep/sil-truce/villiers.webp' : key;
  const response=await env.READING.fetch('https://reading.internal/'+assetKey.split('/').map(encodeURIComponent).join('/'),{headers:forward,method:request.method});
  if(response.status===404)return refused();
  const out=new Response(response.body,response);
  out.headers.set('Vary',vary);
  if(origin)out.headers.set('Access-Control-Allow-Origin',origin);
  out.headers.set('Access-Control-Expose-Headers','Content-Range, Accept-Ranges');
  return out;
}
