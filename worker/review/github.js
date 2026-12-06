// GitHub 저장소(hunj08423-debug/cardbook)를 읽고, 고친 파일들을 커밋 하나로 올리는 일
// 열쇠는 Cloudflare의 비밀값 GITHUB_TOKEN에 두어요(코드나 저장소에는 절대 적지 않아요).
import { Stop } from './util.js';

const repoOf = env => env.GITHUB_REPO || 'hunj08423-debug/cardbook';
export const branchOf = env => env.GITHUB_BRANCH || 'main';
const apiBase = env => (env.GITHUB_API || 'https://api.github.com').replace(/\/+$/, '');
const encPath = p => String(p).split('/').map(encodeURIComponent).join('/');

export async function ghRaw(env, method, path, body) {
  if (!env.GITHUB_TOKEN) {
    throw new Stop('GitHub 열쇠(GITHUB_TOKEN)가 아직 설정되지 않았어요. REVIEW.md의 설정 3단계를 해 주세요.', 503, 'no-token');
  }
  return fetch(`${apiBase(env)}/repos/${repoOf(env)}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${env.GITHUB_TOKEN}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'christculture-review',
      ...(body ? { 'content-type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
}

export function ghError(status) {
  if (status === 401) return new Stop('GitHub 열쇠가 맞지 않거나 기한이 지났어요. 새 열쇠를 만들어 GITHUB_TOKEN을 바꿔 주세요.', 502, 'gh-auth');
  if (status === 403 || status === 404) return new Stop('GitHub 열쇠에 이 저장소를 고칠 권한이 없어요. 열쇠의 저장소(cardbook)와 Contents 권한(Read and write)을 확인해 주세요.', 502, 'gh-perm');
  if (status === 409 || status === 422) return new Stop('GitHub 저장소가 그사이 바뀌었어요. 한 번 더 눌러 주세요.', 409, 'gh-race');
  return new Stop(`GitHub에서 문제가 생겼어요(${status}). 잠시 뒤 다시 해 주세요.`, 502, 'gh');
}

export async function gh(env, method, path, body) {
  const r = await ghRaw(env, method, path, body);
  if (r.ok) return r.json();
  throw ghError(r.status);
}

function b64ToText(b64) {
  const bin = atob(String(b64).replace(/\s/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

// 파일 내용을 글로 읽어요. 없으면 null.
export async function readFile(env, path, ref) {
  const r = await ghRaw(env, 'GET', `/contents/${encPath(path)}?ref=${encodeURIComponent(ref)}`);
  if (r.status === 404) return null;
  if (!r.ok) throw ghError(r.status);
  const j = await r.json();
  if (Array.isArray(j) || j.type !== 'file') throw new Stop(`${path}은 파일이 아니에요.`, 500);
  if (j.encoding === 'base64' && j.content) return b64ToText(j.content);
  const b = await gh(env, 'GET', `/git/blobs/${j.sha}`); // 1MB가 넘는 파일
  return b64ToText(b.content || '');
}

// changes: [{ path, edit(지금 내용 또는 null) → 새 내용 }]
// 모든 파일을 커밋 하나로 올려요. 그사이 누가 먼저 올렸으면 처음부터 다시 해요(최대 세 번).
export async function commitChanges(env, changes, message) {
  const branch = branchOf(env);
  for (let attempt = 0; attempt < 3; attempt++) {
    const ref = await gh(env, 'GET', `/git/ref/heads/${encPath(branch)}`);
    const head = ref.object.sha;
    const commit = await gh(env, 'GET', `/git/commits/${head}`);
    const tree = [];
    for (const c of changes) {
      const cur = await readFile(env, c.path, head);
      const next = c.edit(cur);
      if (next == null || next === cur) continue;
      const blob = await gh(env, 'POST', '/git/blobs', { content: next, encoding: 'utf-8' });
      tree.push({ path: c.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    if (!tree.length) return { sha: head, same: true };
    const t = await gh(env, 'POST', '/git/trees', { base_tree: commit.tree.sha, tree });
    const nc = await gh(env, 'POST', '/git/commits', { message, tree: t.sha, parents: [head] });
    const up = await ghRaw(env, 'PATCH', `/git/refs/heads/${encPath(branch)}`, { sha: nc.sha, force: false });
    if (up.ok) return { sha: nc.sha };
    if (up.status !== 422 && up.status !== 409) throw ghError(up.status);
  }
  throw new Stop('GitHub 저장소가 바빠서 저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.', 503, 'busy');
}

export const commitUrl = (env, sha) => `https://github.com/${repoOf(env)}/commit/${sha}`;
