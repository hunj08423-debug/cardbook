# 2026-12-10 · 지훈님 07:40 '장면 카드(성경 장마다)를 별과 모닥불 사이에 올리고, 검수 틀도' · Claude
# site/bible/data/scenes/ 안의 장 파일(gen-001.json …)을 읽어 index.json(어느 장에 장면 카드가 있는지)을 다시 만들어요.
# 새 장 파일을 넣거나 장면 제목을 고친 뒤에 한 번 돌려 주세요:  python tools/scenes_index.py
import json, os, sys, glob

HERE = os.path.dirname(os.path.abspath(__file__))
DIR = os.path.join(HERE, '..', 'site', 'bible', 'data', 'scenes')

def main():
    chapters = {}
    for fn in sorted(glob.glob(os.path.join(DIR, '*.json'))):
        name = os.path.basename(fn)
        if name == 'index.json':
            continue
        with open(fn, encoding='utf-8') as f:
            doc = json.load(f)
        key = f"{doc['book']}.{doc['ch']}"
        chapters[key] = {
            'file': name, 'key': doc['key'], 'label': doc.get('label', key), 'state': doc.get('state', 'draft'),
            'scenes': [{'id': s['id'], 'ref': s['ref'], 'title': s['title']} for s in doc.get('scenes', [])]
        }
    out = {'v': 1, 'note': '장면 카드가 있는 장. tools/scenes_index.py가 이 폴더의 장 파일을 읽어 다시 만들어요(손으로 고치지 않아요).',
           'chapters': chapters}
    with open(os.path.join(DIR, 'index.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print(f'장 {len(chapters)}개 · 장면 {sum(len(c["scenes"]) for c in chapters.values())}개')

if __name__ == '__main__':
    sys.exit(main())
