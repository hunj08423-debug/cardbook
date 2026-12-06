# 전공자 검수 서버

카드 문장을 전공하신 분께 여쭙고, 답을 살펴 승인하면 카드가 곧바로 고쳐지는 장치예요.
위키백과처럼 빠르게 반영하되, 운영자(또는 다른 전통의 검수자)가 승인한 것만 반영해요.

## 한 바퀴

1. **질문 넣기** · 운영자 화면(christculture.net/review/admin.html) → ‘질문’ → ‘질문 넣기’에서 질문 파일을 넣어요. 질문은 GitHub에 올리지 않아요(아래 ‘질문 더하기’).
2. **초대 링크 만들기** · ‘초대 링크’에서 전공자께 여쭐 질문을 골라 링크를 만들어요. ‘메일 초안 열기’를 누르면 보낼 메일이 미리 써져 있어요.
3. **전공자가 답하기** · 전공자는 링크(christculture.net/review/#k=…)를 열어 질문에 하나씩 답하고, 이름을 밝힐지 고른 뒤 보내요. 로그인은 필요 없어요.
4. **운영자가 살펴보기** · 들어온 답은 ‘기다리는 것’에 모여요. 지금 GitHub에 있는 카드 문장과, 고치면 어떻게 바뀌는지를 함께 보여 줘요.
5. **승인하기** · 승인하면 검수 서버가 GitHub의 카드 파일(`site/data/ch-*.json`)과 검수 기록(`site/data/reviews.json`)을 커밋 하나로 고쳐 올려요. Cloudflare가 다시 배포해서 1~2분 뒤 사이트에 보여요.
6. **사이트에 남기** · 카드 자세히 보기 맨 아래(출처 아래)에 ‘전공자 검수’ 칸이 생겨요. 검수 기록이 있는 카드에만 나와요.

## 반영 규칙

| 답의 종류 | 반영하는 법 |
|---|---|
| 사실 고치기 (`lane: "fact"`) | 운영자가 승인하면 곧바로 반영돼요. |
| 해석이 걸린 문장 (`lane: "read"`) | 운영자가 ‘두 번째 승인 부탁하기’를 눌러 링크를 다른 전통의 검수자께 보내요. 그분이 동의하면 반영되고, 반대하면 의견과 함께 운영자에게 돌아와요. |
| 그대로 맞다는 답 | 문장은 그대로 두고, 검수 기록에 ‘확인함’만 남겨요. |
| 답이 갈렸을 때 | 한쪽으로 정하지 않고 ‘고칠 말’을 ‘1490년 또는 1491년(자료마다 달라요)’처럼 고쳐 써서 반영할 수 있어요. 기록에는 ‘답을 바탕으로 고쳤어요’와 ‘다른 답도 있었어요’가 함께 적혀요. |
| 말로 한 답 | 운영자가 말씀을 읽고 ‘고칠 말’을 직접 써요. 해석이 걸린 문장이면 두 번째 승인을 받아요. |
| 제 분야가 아니에요 | 추천하신 분이 있으면 ‘추천받은 분 목록’에 넣어요. 동의 없이 연락하지 않고, 답해 주신 분께 먼저 소개를 부탁드려요. |

- 반영한 것은 모두 **되돌리기**할 수 있어요(GitHub에 되돌리는 커밋을 올려요).
- 반영한 질문은 저절로 닫히고, 고친 문장은 **‘고친 문장 확인’** 질문이 돼서 다음 초대 링크에 넣을 수 있어요.
- 공개 기록에는 답한 분이 고른 이름(또는 ‘교회사 전공자 한 분’처럼 분야)만 적어요. 메일 주소와 남기신 말씀은 공개 저장소에 올라가지 않아요.

## 어디에 무엇이 있나요

| 파일 | 하는 일 |
|---|---|
| `wrangler.jsonc` | Cloudflare 설정. `site` 폴더는 지금처럼 홈페이지로 나가고, `/api/review/` 요청만 검수 서버가 받아요. |
| `worker/index.js` | 들어오는 요청을 나눠요. |
| `worker/review/api.js` | 검수 서버 본체(초대·답·승인·되돌리기·두 번째 승인). |
| `worker/review/github.js` | GitHub에 커밋을 올려요. |
| `worker/review/text.js` | 카드 문장 바꾸기, 검수 기록 쓰기. |
| `worker/review/auth.js` | 운영자 로그인. |
| `site/review/` | 전공자 화면(`index.html`), 운영자 화면(`admin.html`), 두 번째 승인 화면(`second.html`), 카드의 ‘전공자 검수’ 칸(`card.js`). |
| `site/data/reviews.json` | 공개 검수 기록. 검수 서버가 고쳐 써요. |

질문·답·이름·메일은 Cloudflare D1 데이터베이스 `cardbook-review`에만 있어요. 질문 파일은 이 폴더의 `_검수질문`에 두는데, 이 폴더는 GitHub에 올라가지 않아요(`.gitignore`).

## 처음 한 번 하는 설정

1. **데이터베이스 만들기** · Cloudflare 대시보드 → Storage & databases → D1 SQL database → Create database → 이름 `cardbook-review`. 만들어진 **Database ID**를 `wrangler.jsonc`의 `database_id`에 적어요(비밀값이 아니에요). 표는 검수 서버가 처음 쓸 때 저절로 만들어요.
2. **운영자 비밀번호** · Workers & Pages → `cardbook` → Settings → Variables and Secrets → Add → Type은 **Secret**, 이름 `ADMIN_PASSWORD`, 값은 긴 비밀번호.
3. **GitHub 열쇠** · GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token.
   - Repository access: Only select repositories → `hunj08423-debug/cardbook`
   - Repository permissions → Contents: **Read and write** (나머지는 그대로)
   - 만료 기간: 1년쯤. 만료일을 달력에 적어 두고, 지나기 전에 새 열쇠로 바꿔요.
   - 만든 열쇠를 2번과 같은 곳에 Secret `GITHUB_TOKEN`으로 넣어요.
4. **올리기** · GitHub Desktop에서 커밋하고 push하면 Cloudflare가 배포해요.
5. **확인** · christculture.net/review/admin.html → 로그인 → ‘연결 확인’ → ‘연결 확인하기’. 모두 ‘됐어요’면 끝이에요.

비밀번호와 열쇠는 저장소, 메일, 채팅 어디에도 적지 마세요. Cloudflare 비밀값 칸에만 넣어요.

## 질문 더하기

질문 목록은 ‘아직 확신하지 못하는 문장 목록’이라 공개 저장소에 올리지 않아요. 데이터베이스에만 두어요.

1. 질문 파일(.json)을 `_검수질문` 폴더에 둬요. 첫 묶음은 `_검수질문/첫 질문 묶음.json`이에요.
2. 운영자 화면 → ‘질문’ → ‘질문 넣기’에서 파일을 고르고(또는 내용을 붙여 넣고) **확인해 보기**를 눌러요. 서버가 GitHub의 카드 파일에서 고칠 자리를 정말 찾을 수 있는지 하나하나 확인해요.
3. 모두 괜찮으면 **넣기**를 눌러요. 하나라도 고칠 곳이 있으면 아무것도 넣지 않아요.
4. 같은 `id`로 다시 넣으면 그 질문의 글만 바뀌어요(열고 닫은 상태와 들어온 답은 그대로예요).
5. 가끔 ‘질문 모두 내려받기(백업)’로 받아 두세요. 질문은 GitHub에 기록이 남지 않아서, 이 백업이 기록이 돼요.

질문 하나의 모양이에요.

```json
{
  "id": "stollen-butter-year",
  "card": "adv-stollen",
  "title": "드레스덴 슈톨렌",
  "fields": ["history"],
  "lane": "fact",
  "short": "버터 편지의 해",
  "head": "‘버터 편지’는 1490년에 나왔을까요, 1491년에 나왔을까요?",
  "target": { "file": "site/data/ch-christmas.json", "text": "15세기 말 교황 인노첸시오 8세가" },
  "srcs": [ { "who": "드레스덴 슈톨렌 보호 협회", "says": "1491년", "u": "https://www.dresdnerstollen.com/dresdner-christstollen/" } ],
  "why": "전공자 화면에 보여 줄, 이 질문을 여쭙는 까닭",
  "opts": [
    { "label": "1491년이 맞아요", "to": "1491년 교황 인노첸시오 8세가", "warn": "운영자에게만 보이는 확인할 점" },
    { "label": "지금처럼 ‘15세기 말’이 좋겠어요", "keep": true }
  ]
}
```

- `id`는 영어 소문자·숫자·`-`로 적고, 한 번 정하면 바꾸지 마세요. `re-`로 시작하는 id는 쓰지 않아요(‘고친 문장 확인’ 질문이 써요).
- `target.text`는 카드 파일에 적힌 글자 그대로여야 하고, 한 군데에만 있어야 해요. 같은 문장이 카드와 ‘자세히’ 두 곳에 있어 함께 고쳐야 하면 `"all": true`를 더해요.
- `to`는 `target.text` 자리에 들어갈 글이에요. `keep: true`는 ‘지금 문장이 맞아요’ 선택지예요.
- `lane`: `fact`(사실 고치기, 운영자 승인으로 반영) 또는 `read`(해석이 걸린 문장, 다른 전통의 두 번째 승인이 있어야 반영).
- `fields`(분야): `history` 교회사, `east` 동방 교회 전통, `liturgy` 전례학, `art` 미술사, `bible` 성서학, `culture` 문화신학, `music` 교회 음악, `food` 음식 문화사.
- 질문을 닫으려면 `"closed": true`를 더해 다시 넣거나, 운영자 화면 ‘질문’에서 닫아요.

## 조심할 점

- **커밋하기 전에 먼저 받아 오기.** 검수 서버도 GitHub에 커밋해요. GitHub Desktop에서 커밋하기 전에 `Fetch origin`을 누르고, `Pull origin`이 보이면 먼저 받아 오세요.
- 카드 파일을 손으로 고치다가 질문의 `target.text` 문장을 바꾸면, 그 질문은 전공자 화면에서 ‘그사이 고쳐졌어요’로 빠져요.
- GitHub 열쇠가 만료되면 승인할 때 ‘GitHub 열쇠가 맞지 않거나 기한이 지났어요’라고 나와요. 새 열쇠를 만들어 `GITHUB_TOKEN`을 바꾸면 돼요.
- 비용: Cloudflare Workers와 D1의 무료 범위 안에서 돌아가요.
