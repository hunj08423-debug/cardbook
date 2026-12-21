// Only the bound, unlisted service can resolve a display path to an asset.
// Browser source checks deter casual embedding. They do not authenticate viewers.
const sources = new Set(['https://christculture.net','https://www.christculture.net','https://note.christculture.net','https://hunj08423-debug.github.io']);
const vary = 'Origin, Referer, Sec-Fetch-Dest, Sec-Fetch-Site';
function refused() {
  return new Response('Not found', {status:404, headers:{Vary:vary,'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
}
// Exact links for messenger previews. A changed image requires a new review.
const shareCards = new Map([
  ['/og.jpg', ['c/og.jpg', '5da910517f29968e73b5455db6dc6be804ddfe7682a0a991ed110f3ea3808ec8']],
  ['/m/og.jpg', ['c/m/og.jpg', '50a36602fad82e04edc2fbfd995a40532c50d48d49ed4f0c60530366125060ea']],
  ['/_share/thomas.jpg', ['n/img/thomas-s.jpg', '0e4bb395ff477798fcaf74eba3a4d65584257dcce08f75b7bf4f054bb36ec127']],
  ['/_share/annunciation.jpg', ['v/img/annunciation/lippi-web.jpg', '082bdf7b5ea2a942fa1820691bfb200671f12a2561619ef099198b4c343f687f']],
  ['/_share/dec-2026-issue.jpg', ['n/jinggeomdari/2026-12/og/issue.jpg', 'df946b13e479569f38b1c1e92aec92d8e50f7ef842b5618fe251e6b79a1ed1c4']],
  ['/_share/dec-2026-1.jpg', ['n/jinggeomdari/2026-12/og/1.jpg', 'ad7c25aeaf67d1cef0214de312c08054c0224d0c5120afd544ab15f2248c7744']],
  ['/_share/dec-2026-2.jpg', ['n/jinggeomdari/2026-12/og/2.jpg', '7d03bd4e1dd3890817daff02ec796098f0b3720cbc11a3e0c6d6fa87f15c469b']],
  ['/_share/dec-2026-3.jpg', ['n/jinggeomdari/2026-12/og/3.jpg', 'cdfe1691af188bb6aab9f4077e183fb3a7174a8a7c474182b0e466a081c97f54']],
  ['/_share/dec-2026-4.jpg', ['n/jinggeomdari/2026-12/og/4.jpg', '500d7a2f70fb1a4c0b485aabaaf2cd0025d81c51757667ddacc677326ced4f69']],
  ['/_share/dec-2026-5.jpg', ['n/jinggeomdari/2026-12/og/5.jpg', '575af11a021ff1764ec1417a43f584571df1a90349fe28834cac623e71cfd006']],
  ['/_share/dec-2026-6.jpg', ['n/jinggeomdari/2026-12/og/6.jpg', '530bba6b067e4217d240bbbbe814f55e078e57b0e301f458f722027e514bd293']],
  ['/_share/dec-2026-7.jpg', ['n/jinggeomdari/2026-12/og/7.jpg', '661c75581c527d8a285ab35f7a2a7a3418dc659a458353fe7f0e82a8bf65506f']],
]);
const attribution = new Map([
  ['/_share/dec-2026-4.jpg', ['Yoshi Canopus','Seoul_Anglican_Cathedral-1.jpg','3.0']],
  ['/_share/dec-2026-6.jpg', ['MarkPagl','Bologna-San_Petronio-Meridiana_di_Cassini.jpg','4.0']]
]);
async function shareCard(request, env, path) {
  const [file, approved] = shareCards.get(path);
  const src = await env.READING.fetch('https://reading.internal/' + file);
  if (src.status !== 200 || src.headers.get('Content-Type')?.split(';')[0] !== 'image/jpeg') return refused();
  const bytes = await src.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  if (hex !== approved) return refused();
  const headers = new Headers({
    'Content-Type': 'image/jpeg', 'Content-Length': String(bytes.byteLength),
    'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff'
  });
  if (attribution.has(path)) {
    const [artist, original, version] = attribution.get(path);
    headers.set('Link', '<https://commons.wikimedia.org/wiki/File:' + original + '>; rel="describedby", <https://creativecommons.org/licenses/by-sa/' + version + '/>; rel="license"');
    headers.set('X-Image-Credit', artist + ' / Wikimedia Commons / cropped / CC BY-SA ' + version);
  }
  return new Response(request.method === 'HEAD' ? null : bytes, {headers});
}
export async function display(request, env, url) {
  if (!env.READING || !['GET','HEAD'].includes(request.method)) return refused();
  if (shareCards.has(url.pathname)) return shareCard(request, env, url.pathname);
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
