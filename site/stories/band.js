/* 별과 모닥불 사이로 들어가는 문. 둘러보기에 <div data-byeol="방"></div> 를 두고 이 파일을 부르면 그 자리에 ‘성경 이야기관’을 채움.
   다른 쪽에서는 byeol.today(), byeol.find('LUK',2) 로 이야기의 이름과 주소를 얻음
   2026-12-28 밤, 지훈님 21시 37분 “처음 만나는 기독교 사이트에서 사람들이 볼 수 있도록 오픈만 해둡시다”, 21시 45분 “전용 칸을 하나 더 만들던가” → 첫 화면은 그대로 두고 둘러보기에 방 하나
   이야기의 이름과 한 줄은 첫 화면(stories/index.html)에서 그대로 옮김. 사이트/띠짓기.py 가 만들고, 이야기가 늘면 이 파일만 새로 올리면 됨 */
(()=>{const 집='https://christculture.net/stories/',L=[["david","사무엘상 17장","다윗과 골리앗","왕의 갑옷을 벗어 놓고, 시냇가에서 돌 다섯 개를 골라요.","img/david.webp","다윗과 골리앗의 싸움을 새긴 비잔틴 은접시","다윗"],["jonah","요나 1–4장","요나와 큰 물고기","가라는 데로 안 가고, 배를 타고 달아나요.","img/jonah.webp","바다 괴물의 입에서 나오는 요나 대리석 조각","요나"],["esther","에스더 1–10장","에스더와 잠 못 든 왕","부르지 않았는데 왕 앞에 나가면 죽어요.","img/esther.webp","나무 막대에 감긴 에스더 두루마리의 끝. 악사와 배가 그려져 있어요","에스더"],["moses","출애굽기 1–15장","모세와 갈라진 바다","모세가 뻗은 지팡이가 옆 장까지 넘어가요.","img/moses.webp","펼친 그림책. 오른쪽 장의 모세가 뻗은 지팡이가 왼쪽 장의 바다까지 넘어가 있어요","모세"],["psalms","시편","시편과 달에 두고 온 노래","달에는 노래가 한 곡 있어요. 성경에 있는 노래예요.","img/psalms.webp","까만 하늘에 떠 있는 둥근 달. 아폴로 11호가 돌아오는 길에 찍은 사진이에요","시편"],["twelve","호세아 – 말라기","열두 예언자의 작은 책","글자마다 한 사람씩 들어 있어요. 마지막 사람의 말은 중간에 끊겨요.","img/twelve.webp","13세기의 책장. 파란 구슬무늬로 꾸민 첫 글자 속에 예언자 호세아가 흰 두루마리를 들고 서서 위를 봐요","열두 예언자"],["vision","요한계시록 1–22장","요한의 환상과 작은 창","그림의 틀 밖에 한 사람이 서 있어요. 작은 창 하나를 두고서요.","img/vision2.webp","13세기의 책장. 그림의 틀 밖에 선 요한이 틀에 난 작은 창 곁에 있고, 틀 안에는 보좌에 앉은 분과 관을 쓴 장로들이 있어요","요한의 환상"],["paul","사도행전 13–28장","바울과 끝이 사라진 지도","지도가 끊긴 그 땅에 바울은 꼭 가려고 했어요. 그는 갔을까요?","img/paul.webp","로마의 길을 그린 옛 지도의 찢긴 왼쪽 끝. 붉은 길들이 지도가 찢긴 곳에서 끊겨요","바울"],["church","사도행전 1–12장","첫 교회와 문 밖의 사람들","문을 열면 생각지 못한 사람이 서 있어요. 안으로 들였을까요?","img/church.webp","활짝 열린 로마 시대의 그림 문. 문 안의 옛 그림에 두 사람이 서 있고, 오른쪽 사람은 개의 머리를 한 것처럼 보여요","첫 교회"],["easter","요한복음 20–21장, 누가복음 24장","부활과 늦게 알아본 얼굴","마리아는 뒤에 선 분을 알아보지 못했어요. 이름을 부르시기 전까지는요.","img/easter2.webp","상아에 새긴 옛 그림. 왼쪽에 두 손을 앞으로 뻗은 마리아가 있고, 오른쪽에 마리아를 돌아보며 손을 내민 예수님이 서 있어요","부활"],["week","마가복음 11–15장","마지막 한 주와 남은 촛불 하나","옛 교회는 초를 하나씩 껐어요. 그런데 마지막 하나는 끄지 않고 숨겼어요.","img/week.webp","캄캄한 벽 앞에 세모꼴로 선 놋 촛대. 초 열다섯 자루에 모두 불이 켜져 있어요","마지막 한 주"],["galilee","마가복음 1–9장","갈릴리와 사라진 폭풍","보스턴의 미술관에는 빈 액자가 걸려 있어요. 이 폭풍이 있던 자리예요.","img/galilee.webp","금빛 액자 안에서 폭풍에 기울어진 배의 그림이 하늘 쪽부터 사라지고, 그 자리에 빈 벽의 무늬가 드러나고 있어요","갈릴리"],["nativity","마태복음 1–2장, 누가복음 1–2장","베들레헴과 두 권의 책","구유 장식의 목자들과 박사들은 성경에서 한 번도 만나지 않아요.","img/nativity2.webp","솔잎빛 상 위에 옛 인형들로 차린 구유 한 벌. 가운데의 작은 침대에 아기가 누워 있고, 왼쪽에는 낙타와 박사들, 오른쪽에는 목자들과 양이 있어요. 그 위로 천사 셋이 떠 있어요","예수의 탄생"],["daniel","다니엘 1–6장","다니엘과 다섯 번의 인사","같은 인사가 다섯 번. 마지막 한 번은 사자굴 속에서 들려와요.","img/daniel.webp","금빛 판에 가는 선으로 새긴 사자의 얼굴. 갈기가 얼굴을 감싸고, 두 눈이 앞을 바라보고 있어요","다니엘"],["hezekiah","열왕기하 18–20장","히스기야와 돌아간 그림자","그림자는 늘 앞으로 가요. 그런데 이날은 뒤로 물러갔어요.","img/hezekiah.webp","햇빛을 받은 돌계단에 여섯 모로 된 점토 기둥이 서 있어요. 기둥에는 작은 쐐기 글씨가 가득하고, 기둥의 그림자가 계단에 꺾여 드리워 있어요","히스기야"],["return","에스라, 느헤미야","돌아온 사람들과 멀리 들린 소리","예루살렘의 큰 소리가 두 번, 멀리까지 들렸어요. 무슨 소리였을까요?","img/return.webp","푸른 벽돌로 둥글게 지은 성벽. 벽돌마다 한글이 적혀 있고, 가운데의 작은 성전에서 금빛 물결이 땅 위로 멀리 퍼져 나가요","돌아온 사람들"],["eden","창세기 2–4장","에덴동산과 두 번의 물음","천 년쯤 된 상아 상자에, 한 줄의 물음이 새겨져 있어요.","img/eden2.webp","붉은 땅 위에 놓인 네모난 상아 상자. 작은 칸마다 얼굴과 나무와 뱀이 새겨져 있고, 따뜻한 빛이 비쳐요","에덴동산"],["joshua","여호수아 1–11장, 24장","여호수아와 듣고 있던 돌","강바닥에서 가져온 돌 열둘. “이 돌들은 무슨 뜻이에요?”","img/joshua.webp","돌을 손에서 손으로 올려 주는 두 사람과, 쌓은 돌 위에서 받으려고 몸을 숙인 두건 쓴 노인. 따뜻한 빛이 얼굴과 돌에만 닿아요","여호수아"],["wilderness","민수기, 신명기 34장","광야와 육십만 불빛","사람을 두 번 셌어요. 수는 거의 그대로인데, 그사이에 바뀐 것이 있어요.","img/wilderness.webp","밤의 광야에 켜진 수많은 불빛. 네모난 진이 가운데의 밝은 빛 하나를 둘러싸고, 위에는 별이 가득해요","광야"],["saul","사무엘상 3장, 8–31장","사울과 두 번의 밥상","왕으로 뽑히기 전에도, 두려워 떨던 밤에도, 누군가 밥상을 차려 주었어요.","img/saul.webp","금빛 왕관을 쓰고 똑바로 앞을 보는 사울. 연둣빛 옷을 입고 한 손을 가슴에 대고 있어요. 둘레의 사람들이 어둠 속에서 그를 올려다봐요","사울"],["solomon","열왕기상 1–11장","솔로몬과 열두 조각","지혜로운 마음을 구한 왕이 있었어요. 뒷날 한 예언자는 새 옷을 열두 조각으로 찢어요.","img/solomon.webp","비단에 색실로 수놓은 솔로몬. 검은 왕관을 쓰고 왕의 지팡이를 가슴에 안고 있어요. 오른쪽에는 커다란 꽃이 있어요","솔로몬"],["elijah","열왕기상 17–19장, 열왕기하 2장","엘리야와 세미한 소리","바람과 지진과 불이 지나간 뒤에, 세미한 소리가 있었어요.","img/elijah.webp","바위 굴 앞에서 손을 귀 가까이에 대고 위를 바라보는 엘리야. 오른쪽 위에는 빵을 문 까마귀, 왼쪽 먼 하늘에는 작은 불수레가 있어요","엘리야"],["ruth","룻기 1–4장","룻과 펼친 겉옷","비어 돌아온 시어머니에게, 며느리가 겉옷에 보리를 담아 와요.","img/ruth.webp","별이 뜬 밤길을, 커다란 꾸러미를 안고 걸어가는 룻의 뒷모습. 꾸러미만 금빛이고, 멀리 성이 보여요","룻"],["samson","사사기 13–16장","삼손과 손을 붙든 소년","맨손으로 사자를 찢은 사람이, 끝에는 한 소년에게 손을 붙들려요.","img/samson.webp","붉게 물들인 둥근 놀이말. 눈을 부릅뜬 삼손이 나귀 턱뼈를 들고 서 있고, 둘레에 사람들이 넘어지고 있어요","삼손"],["abraham","창세기 12–25장","아브라함과 셀 수 없는 별","온 땅을 약속받은 사람이 밭 하나를 사요.","img/abraham2.webp","흰옷을 입고 흰 수염이 난 아브람이 고개를 들어 위를 봐요. 위에는 별이 박힌 푸른 하늘이 있고, 거기서 손이 내려와요","아브라함"],["noah","창세기 6–9장","노아와 열린 창","문은 하나님이 닫으셨고, 창은 노아가 열었어요.","img/noah2.webp","쏟아지는 비 속에 돛을 단 방주가 그려진 색유리창. 방주 지붕에서 흰 비둘기가 날개를 펴고, 앞쪽에는 물에 갇힌 사람들이, 맨 아래에는 글이 적힌 판을 든 두 사람이 있어요","노아"],["job","욥기 1–42장","욥과 걸어 둔 악기","하루에 재산과 자녀를 잃은 사람에게, 친구들의 말이 쌓여 가요.","img/job.webp","나무에 걸린 악기들. 그 아래에 욥과 아내가 책을 펴고 앉아 있고, 자녀들이 둘러 있어요","욥"],["jacob","창세기 25–35장","야곱과 긴 밤","며칠만 피해 있으라던 길에서 스무 해가 지나요.","img/jacob2.webp","밤빛 속에 머리를 괴고 잠든 야곱. 곁의 사다리로 천사들이 오르내리고, 맨 위 구름 속에 하나님으로 보이는 모습이 있어요","야곱"],["sinai","출애굽기 16–40장","시내산과 깨진 돌판","산 위에서 받은 돌판이 산 아래에서 깨져요.","img/sinai.webp","어두운 벽에 걸린 색유리창. 모세가 글자가 적힌 돌판을 들고 서 있고, 창의 빛깔이 바닥에 길게 비쳐요","시내산"],["absalom","사무엘하 13–19장","다윗과 압살롬","자기를 쫓아낸 아들을 살려 달라고 아버지가 부탁해요.","img/absalom.webp","비스듬히 세운 양피지 한 장. 네 칸에 다윗과 압살롬의 이야기가 그려져 있고 금박이 반짝여요","압살롬"],["joseph","창세기 37–50장","요셉과 빼앗긴 옷","형들이 동생의 옷을 벗기고 구덩이에 던져요.","img/joseph.webp","붉은 바탕에 요셉 이야기를 짜 넣은 둥근 천. 가장자리가 해지고 뜯겨 있어요","요셉"],["jeremiah","열왕기하 25장과 예레미야","예레미야와 불타는 성","어두운 그림 속에 불타는 예루살렘이 숨어 있어요.","img/jeremiah.webp","어둠 속에 머리를 괴고 앉은 예레미야. 왼쪽 뒤에서 예루살렘이 불타고 있어요","무너진 예루살렘"]],곁=[["rebecca","창세기 24장, 아브라함의 곁 이야기","우물가의 리브가","낯선 사람에게 물을 주고, 낙타들이 마실 물까지 길어요.","","","우물가의 리브가"],["sixdays","창세기 1장, 에덴동산의 곁 이야기","바다 괴물과 엿새","1539년의 바다 지도에는 바다마다 괴물이 있어요. 성경의 첫 장에도 하나 있어요.","","","바다 괴물과 엿새"]],장표="EXO 1-15 moses|EXO 16-40 sinai|JOS 1-11 joshua|JOS 13-14 joshua|JOS 24 joshua|JDG 13-16 samson|RUT 1-4 ruth|1SA 3 saul|1SA 8-15 saul|1SA 17 david|1SA 18-19 saul|1SA 22-24 saul|1SA 26 saul|1SA 28 saul|1SA 31 saul|JON 1-4 jonah|EST 1-10 esther|GEN 1 sixdays|GEN 2-4 eden|GEN 6-9 noah|GEN 12-23 abraham|GEN 24 rebecca|GEN 25-35 jacob|GEN 37 joseph|GEN 39-50 joseph|2SA 13-19 absalom|2KI 2 elijah|2KI 18-20 hezekiah|2KI 24-25 jeremiah|JER 1 jeremiah|JER 20 jeremiah|JER 25 jeremiah|JER 29 jeremiah|JER 36 jeremiah|JER 38-40 jeremiah|LAM 1-3 jeremiah|JOB 1-42 job|1KI 1-11 solomon|1KI 17-19 elijah|NUM 1-2 wilderness|NUM 6 wilderness|NUM 9-14 wilderness|NUM 16-17 wilderness|NUM 20-27 wilderness|NUM 33 wilderness|DEU 34 wilderness|EZR 1-10 return|NEH 1-13 return|2CH 32 hezekiah|ISA 36-39 hezekiah|DAN 1-6 daniel|MAT 1-2 nativity|MAT 28 easter|LUK 1-2 nativity|LUK 24 easter|MRK 1-9 galilee|MRK 11-15 week|MRK 16 easter|JHN 20-21 easter|ACT 1-12 church|ACT 13-28 paul|REV 1-22 vision|HOS 1-14 twelve|JOL 1-3 twelve|AMO 1-9 twelve|OBA 1 twelve|MIC 1-7 twelve|NAM 1-3 twelve|HAB 1-3 twelve|ZEP 1-3 twelve|HAG 1-2 twelve|ZEC 1-14 twelve|MAL 1-4 twelve|PSA 1-150 psalms";
const 하루=864e5,날=(y,m,d)=>Date.UTC(y,m-1,d);
/* 부활절(서방 교회) */
const 부활절=Y=>{const a=Y%19,b=Y/100|0,c=Y%100,d=b>>2,e=b%4,f=(b+8)/25|0,g=(b-f+1)/3|0,h=(19*a+b-d-g+15)%30,i=c>>2,k=c%4,l=(32+2*e+2*i-h-k)%7,m=(a+11*h+22*l)/451|0,n=h+l-7*m+114;return 날(Y,n/31|0,n%31+1)};
/* 오늘의 이야기: 절기에는 그 절기의 이야기, 다른 날에는 날마다 하나씩 차례로 */
const 오늘=()=>{const t=new Date,y=t.getFullYear(),n=날(y,t.getMonth()+1,t.getDate()),E=부활절(y),찾=r=>L.find(x=>x[0]===r);const m=t.getMonth()+1,d=t.getDate();
  const r=m===12||(m===1&&d<7)?'nativity':n>=E-7*하루&&n<E?'week':n>=E&&n<E+14*하루?'easter':Math.abs(n-(E+49*하루))<=3*하루?'church':0;
  return r&&찾(r)||L[(Math.floor(n/하루)*11)%L.length]};
/* 다른 쪽에서 쓰는 길: byeol.today() 오늘의 이야기, byeol.find('LUK',2) 그 장의 이야기(없으면 null). 책 이름은 성경 세 글자(GEN … REV) */
const 꺼냄=x=>x&&{id:x[0],where:x[1],title:x[2],line:x[3],img:x[4]?집+x[4]:'',alt:x[5]||'',k:x[6],url:집+x[0]+'/'};
const 장=(책,c)=>{const b=String(책).toUpperCase(),q=장표.split('|').map(z=>z.split(' ')).find(([k,r])=>k===b&&(([m,n])=>c>=+m&&c<=+(n||m))(r.split('-')));return q?꺼냄([...L,...곁].find(x=>x[0]===q[2])):null};
window.byeol={today:()=>꺼냄(오늘()),find:장,all:()=>[...L,...곁].map(꺼냄),home:집,room:집+'room/'};
const e=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* 방: 둘러보기(#hub)에 들어가는 ‘성경 이야기관’. 물건 하나를 크게 세우고 그 이야기의 한 줄을 곁에 적음. 아래 선반에서 다른 물건을 고르면 그 물건이 위로 올라오고, 선반에는 고른 물건이 표시됨
   2026-12-28 21시 51분, 지훈님 “괜찮네요. 다만 재밌어 보이진 않아요 솔직히... 더 좋은 방안 있나요?” → 세 칸 카드 대신 물건
   2026-12-28 22시 21분, 지훈님 “솔직히 말해서 나빠보이진 않아요 본인이 봤을 땐 어때요?” → 작은 물건 열여섯 개는 눈이 갈 곳이 없고, 까만 바탕에 맞춘 그림은 밝은 종이에서 얼룩으로 보임 → 하나만 크게, 둘레가 깨끗한 물건만
   물건 그림은 바탕만 덜고 그대로 줄인 것. 그림자는 화면에서 만든 것 */
const 옷=`.byl{--c:var(--xh-story,#8a4b1f)}.byl *{box-sizing:border-box}.byl a{color:var(--c)}.byl p{margin:0}.byl :focus-visible{outline:3px solid var(--c);outline-offset:4px;border-radius:8px}
.byl-s{display:grid;grid-template-columns:minmax(0,45fr) minmax(0,55fr);column-gap:clamp(24px,5vw,64px);align-items:center;margin-top:18px}
.byl-m{position:relative;z-index:2;display:flex;align-items:flex-end;justify-content:center;height:372px;-webkit-tap-highlight-color:transparent}.byl-m img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;filter:drop-shadow(0 15px 13px #3a220c4d);transition:transform .35s cubic-bezier(.2,.8,.3,1)}
.byl .byl-c{grid-column:1;margin-top:14px;text-align:center;font-size:14.5px;line-height:1.55;color:var(--ink3,#665a4b);word-break:keep-all;text-wrap:balance}
.byl .byl-o{margin-bottom:10px;font-weight:700;font-size:15px;color:var(--c)}.byl-o.없{visibility:hidden}.byl .byl-h{font-family:"Gowun Batang","Noto Serif KR",serif;font-weight:700;font-size:clamp(28px,2.9vw,37px);line-height:1.46;letter-spacing:-.01em;color:var(--ink,#2a221b);word-break:keep-all;text-wrap:balance}.byl-h span{display:block;text-wrap:balance}.byl .byl-n{margin-top:14px;font-size:16.5px;line-height:1.6;color:var(--ink2,#5b4f42);word-break:keep-all}
.byl-n b{font-weight:700}.byl-n i{font-style:normal}.byl .byl-g{display:flex;flex-wrap:wrap;align-items:center;gap:8px 24px;margin-top:24px}.byl-g .go{display:inline-flex;align-items:center;min-height:50px;padding:0 28px;border-radius:25px;background:var(--c);color:var(--xh-contrast,#fff);font-weight:700;font-size:17px;text-decoration:none}.byl-g .go:hover{background:color-mix(in srgb,var(--c) 85%,var(--ink,#2a221b))}
.byl-shelf{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;align-items:center;gap:10px;margin-top:30px}.byl-step{display:grid;place-items:center;padding:0;width:44px;height:44px;border:1px solid var(--rule,#cbbfa7);color:var(--c);background:var(--leaf,#fff);border-radius:50%;cursor:pointer}.byl-step:hover{border-color:currentColor}.byl-step:disabled{visibility:hidden}
.byl-l{list-style:none;position:relative;margin:0;padding:0 4px;display:grid;grid-template-columns:repeat(var(--slots,8),minmax(0,1fr));border-bottom:3px solid #cbbfa7}.byl-l::after{content:"";position:absolute;left:0;right:0;bottom:-13px;height:10px;background:linear-gradient(#4a2f122e,#4a2f1200);pointer-events:none}
.byl-l button{display:flex;align-items:flex-end;justify-content:center;width:100%;height:112px;padding:0 9px 2px;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent}.byl-l img{display:block;max-width:100%;max-height:100px;width:auto;height:auto;filter:drop-shadow(0 4px 3px #3a220c47);transition:transform .28s cubic-bezier(.2,.8,.3,1),opacity .4s;transform-origin:50% 100%}
.byl-l button:hover img{transform:translateY(-6px)}.byl-l .on{cursor:default}.byl-l .on img,.byl-l .on:hover img{filter:none;opacity:.66;transform:none}
@keyframes byl{from{opacity:0;transform:translateY(12px)}}@media(prefers-reduced-motion:no-preference){.byl-t.새>*,.byl-c.새{animation:byl .42s cubic-bezier(.2,.8,.3,1) backwards}.byl-m:hover img{transform:translateY(-4px)}}
/* 휴대폰: 큰 물건 바로 아래에 선반, 그 아래에 한 줄. 선반의 물건을 누르면 바로 위와 아래에서 바뀌는 것이 보이게 */
@media(max-width:700px){.byl{display:flex;flex-direction:column}.byl-s{display:contents}.byl-m{order:1;height:226px;margin-top:12px}.byl .byl-c{order:2;margin-top:10px;font-size:14px;line-height:1.5;min-height:42px}.byl-shelf{order:3;gap:2px;margin-top:12px}.byl-step{border:none;background:none}.byl-l{padding:0}.byl-l button{height:76px;padding:0 5px 2px}.byl-l img{max-height:66px}.byl-t{order:4;margin-top:26px;min-height:262px}.byl-o.없{display:none}.byl .byl-o{margin-bottom:6px;font-size:14.5px}.byl .byl-h{font-size:24px;line-height:1.45}.byl .byl-n{margin-top:10px;font-size:15.5px}.byl-n b{display:block}.byl-n i{display:none}.byl .byl-g{margin-top:16px;gap:4px 20px}}`;
let 옷입힘=0;const 옷입히기=()=>{if(옷입힘)return;옷입힘=1;const s=document.createElement('style');s.textContent=옷;document.head.append(s)};
/* 물건: [방, 이름표, 한 줄(0이면 첫 화면의 한 줄), 그림 설명(0이면 첫 화면의 설명)]. 오늘의 이야기가 맨 앞이고, 나머지는 날마다 한 칸씩 돌아감 */
const 물건=[["psalms","아폴로 11호가 돌아오는 길에 찍은 달, 1969년",0,0],["samson","상아 놀이말, 1140–1150년 독일. 메트로폴리탄 미술관",0,0],["jonah","대리석 조각, 280–290년 소아시아. 클리블랜드 미술관",0,0],["absalom","그림책에서 빠져나온 양피지 한 장, 1250년쯤 북프랑스. 게티 미술관",0,0],["nativity","아기 예수의 침대, 15세기 남네덜란드. 메트로폴리탄 미술관","침대 한쪽 끝에는 박사들이, 다른 끝에는 목자들이 있어요. 성경에서도 둘은 만나지 않아요.","네 기둥 사이에 작은 종들이 달린 아기 예수의 침대. 붉은 수를 놓은 이불과 베개가 놓여 있어요"],["hezekiah","산헤립의 점토 기둥, 기원전 704–681년. 시카고 대학교 고대 문화 연구소 박물관","앗수르 왕은 히스기야를 ‘새장 속의 새처럼’ 가두었다고 적었어요. 성을 빼앗았다는 말은 없어요.","작은 쐐기 글씨가 가득 적힌 여섯 모 점토 기둥"],["david","비잔틴 은접시, 629–630년. 메트로폴리탄 미술관",0,0],["moses","윌리엄 드 브레일스의 그림책, 1250년쯤 영국. 월터스 미술관",0,0],["joseph","이집트에서 나온 둥근 천, 7세기. 메트로폴리탄 미술관",0,0],["galilee","렘브란트의 그림이 걸려 있던 액자. 1990년에 도둑맞았어요. 보스턴 이저벨라 스튜어트 가드너 미술관",0,0],["saul","이집트의 무덤에서 나온 빵, 기원전 15세기. 메트로폴리탄 미술관",0,"갈색으로 구운 빵 한 덩이. 아래쪽이 떨어져 나가 속이 보여요"],["noah","색유리창 〈대홍수〉, 1531년 프랑스. 메트로폴리탄 미술관",0,0],["easter","상아 판, 1115–1120년쯤 스페인. 메트로폴리탄 미술관",0,"상아 판 한 장. 위에는 길을 가는 세 사람이, 아래에는 두 손을 뻗은 마리아와 예수님이 새겨져 있어요"],["church","로마 별장의 벽에 그린 문, 기원전 50–40년쯤. 문 안의 두 사람은 1475년 아르메니아 책의 그림이에요",0,"활짝 열린 로마 시대의 그림 문. 문 안의 옛 그림에 두 사람이 서 있고, 오른쪽 사람은 개의 머리를 한 것처럼 보여요"],["vision","요한계시록 그림책, 1255–1260년쯤 영국. 게티 미술관",0,0]],하루순서=()=>{const o=오늘(),n=Math.floor((Date.now()-new Date().getTimezoneOffset()*6e4)/하루),A=물건.map(z=>{const x=L.find(y=>y[0]===z[0]);return x&&{방:z[0],표:z[1],줄:z[2]||x[3],말:z[3]||x[5],작:집+'img/'+(z[3]?'t-':'s-')+z[0]+'.webp',큰:집+'img/b-'+z[0]+'.webp',곳:x[1],이름:x[2]}}).filter(Boolean),돎=A.map((_,k)=>A[(k+n)%A.length]),i=돎.findIndex(q=>q.방===o[0]);return i<1?돎:[돎[i],...돎.slice(0,i),...돎.slice(i+1)]};
const 채우기=x=>{if(x.dataset.byl||!L.length||!물건.length)return;x.dataset.byl=1;옷입히기();const S=하루순서(),몇=()=>matchMedia('(max-width:359px)').matches?4:matchMedia('(max-width:700px)').matches?5:8,느림=matchMedia('(prefers-reduced-motion:reduce)').matches;let 첫=0,골=-1,판=[];
  const 화살표=(방향,설명)=>`<button class="byl-step" type="button" data-step="${방향}" aria-label="${설명}"><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="${방향<0?'M15 5l-7 7 7 7':'M9 5l7 7-7 7'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
  x.innerHTML=`<section class="xh-hall xh-story byl" id="xh-story" aria-labelledby="xh-story-t">
    <header class="xh-hall-head">
      <div class="byl-head">
        <h3 class="xh-hall-name" id="xh-story-t">성경 이야기관</h3>
        <button type="button" class="byl-find" aria-controls="byl-links" aria-expanded="false">다른 이야기 찾기
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="m3 6 5 5 5-5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
      </div>
      <nav class="byl-links" id="byl-links" aria-label="다른 이야기 찾기" hidden>
        <a href="${집}">밤하늘에서 모두 보기 →</a>
        <a href="${집}room/">자료실에서 장과 절로 찾기 →</a>
      </nav>
      <p class="xh-hall-tag">물건을 고르고 큰 그림을 눌러 보세요.</p>
    </header>
    <div class="byl-s"><a class="byl-m"></a>
      <div class="byl-t" aria-live="polite">
        <p class="byl-o">오늘 꺼내 둔 물건</p><p class="byl-h"></p><p class="byl-n"></p>
        <p class="byl-g"><a class="go">이야기 열기</a></p>
      </div>
      <p class="byl-c"></p>
    </div>
    <div class="byl-shelf" role="group" aria-label="이야기 물건 고르기">
      ${화살표(-1,'이전 선반 보기')}<ul class="byl-l"></ul>${화살표(1,'다음 선반 보기')}
    </div>
  </section>`;
  const $=k=>x.querySelector('.byl-'+k),대=$('m'),말=$('t'),선=$('l'),표=$('c');
  const 찾기=$('find'),길=$('links');
  const 펼치기=열림=>{
    길.hidden=!열림;
    찾기.setAttribute('aria-expanded',String(열림));
  };
  찾기.addEventListener('click',()=>펼치기(길.hidden));
  x.querySelector('header').addEventListener('keydown',v=>{
    if(v.key==='Escape'&&!길.hidden){펼치기(false);찾기.focus()}
  });
  /* 고른 물건은 선반에서 위로 올라가고, 선반에 표시함. 손 1: 사람이 고른 것이라 올라가는 모습을 보여 줌 */
  const 고르기=(k,손)=>{if(k===골)return;골=k;const q=판[k],작=선.children[k].querySelector('img'),r0=작.getBoundingClientRect(),i=new Image;[...선.children].forEach((l,n)=>{l.firstChild.classList.toggle('on',n===k);l.firstChild.setAttribute('aria-pressed',n===k)});
    i.alt=q.말;i.decoding='async';i.src=q.큰;const 놓기=()=>{if(판[골]!==q)return;대.replaceChildren(i);if(손&&!느림&&r0.width){const r=i.getBoundingClientRect();i.animate([{transform:`translate(${r0.left+r0.width/2-r.left-r.width/2}px,${r0.top+r0.height/2-r.top-r.height/2}px) scale(${r0.height/r.height})`},{transform:'none'}],{duration:620,easing:'cubic-bezier(.22,.7,.2,1)'})}};i.decode().then(놓기,놓기);
    대.href=x.querySelector('.go').href=집+q.방+'/';대.setAttribute('aria-label',q.이름+' 이야기 열기');$('o').classList.toggle('없',첫+k>0);$('h').innerHTML=q.줄.replace(/([.?!])\s+/g,'$1\n').split('\n').map(t=>`<span>${e(t)}</span>`).join(' ');$('n').innerHTML=`<b>${e(q.이름)}</b><i> · </i>${e(q.곳)}`;표.textContent=q.표;if(손)for(const w of[말,표]){w.classList.remove('새');void w.offsetWidth;w.classList.add('새')}};
  const 넘김=x.querySelectorAll('.byl-step');
  const 차리기=(손,번호=0)=>{
    const 칸=몇();
    첫=Math.floor(번호/칸)*칸;
    판=S.slice(첫,첫+칸);
    선.style.setProperty('--slots',판.length);
    넘김.forEach(b=>b.disabled=S.length<=칸);
    선.innerHTML=판.map(q=>`<li><button type="button" aria-pressed="false" aria-label="${e(q.표+'. '+q.이름)}"><img src="${q.작}" alt="" decoding="async"></button></li>`).join('');골=-1;고르기(번호-첫,손)};
  선.addEventListener('pointerover',v=>{const l=v.target.closest('li');if(l)new Image().src=판[[...선.children].indexOf(l)].큰});
  선.addEventListener('click',v=>{const l=v.target.closest('li');if(l)고르기([...선.children].indexOf(l),1)});
  /* 화살표로 선반을 한 줄씩 넘기고 화면 폭이 바뀌면 고른 물건을 유지해요. */
  넘김.forEach(b=>b.addEventListener('click',()=>{
    const 칸=몇(),줄=Math.ceil(S.length/칸);
    차리기(1,((첫/칸+Number(b.dataset.step)+줄)%줄)*칸);
  }));
  let 앞=몇();
  const 크기변경=()=>{
    if(!x.isConnected){removeEventListener('resize',크기변경);return}
    if(앞!==몇()){앞=몇();차리기(0,첫+골)}
  };
  addEventListener('resize',크기변경);
  차리기(0)
};
const 살피기=()=>document.querySelectorAll('[data-byeol]').forEach(채우기);
const 시작=()=>{살피기();new MutationObserver(살피기).observe(document.body,{childList:true,subtree:true})};document.body?시작():addEventListener('DOMContentLoaded',시작)})();
