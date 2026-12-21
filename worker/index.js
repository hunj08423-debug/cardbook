// 처음 만나는 기독교 문화 · christculture.net
// site 폴더는 지금처럼 그대로 홈페이지로 나가요(정적 파일).
// 이 스크립트는 site 폴더에 없는 주소로 온 요청만 받는데, 그 가운데 /api/review/ 로 오는 것만 직접 처리해요.
// 전공자 검수 서버의 자세한 설명은 저장소의 REVIEW.md에 있어요.
import { display } from './display.js';
import { handleReview } from './review/api.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/review/')) return handleReview(request, env, ctx, url);
    if (url.pathname.startsWith('/_read/') || /\.(?:webp|jpe?g|png|webm|mp4|mp3|m4a|gif|wav|ogg|avif)$/i.test(url.pathname)) {
      return display(request, env, url);
    }
    return env.ASSETS.fetch(request);
  }
};
