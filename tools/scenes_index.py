"""배포 때 공개용 장 파일만 읽는다. PC에서는 python tools/scenes_index.py 로 확인한다."""
import json
import re
from pathlib import Path

DIR = Path(__file__).resolve().parents[1] / 'site' / 'bible' / 'data' / 'scenes'


def chapter_index(folder):
    canon = json.loads((folder.parent / 'canon.json').read_text(encoding='utf-8-sig'))
    books = {book['code']: book for book in canon['books']}
    chapters = {}
    for path in sorted(folder.glob('*.json')):
        # 작업용 사본이나 출처 기록은 장면 목록에 싣지 않는다.
        if not re.fullmatch(r'[1-3a-z][a-z]{2}-\d{3}\.json', path.name):
            continue
        doc = json.loads(path.read_text(encoding='utf-8-sig'))
        code, ch = doc['book'], int(doc['ch'])
        if (code not in books or not 1 <= ch <= books[code]['chapters']
                or path.stem != doc['key'] or path.stem != f'{code.lower()}-{ch:03d}'):
            raise ValueError(f'{path.name}: 책 코드와 장 번호를 확인하세요.')
        key = f'{code}.{ch}'
        state = doc.get('state', 'draft')
        if not doc.get('scenes') or state in ('hidden', 'private', 'withdrawn', 'deleted'):
            continue
        scenes = []
        for s in doc['scenes']:
            # 종전의 [첫절, 끝절]과 새 카드의 [첫절, …, 끝절]을 모두 받는다.
            numbers = [int(v) for v in s['vs']]
            if not numbers or min(numbers) < 1 or numbers != sorted(numbers):
                raise ValueError(f"{path.name}: {s['id']}의 절 범위를 확인하세요.")
            scenes.append({'id': s['id'], 'ref': s['ref'], 'title': s['title'],
                           'vs': [numbers[0], numbers[-1]]})
        chapters[key] = {
            'file': path.name, 'key': doc['key'], 'bookName': books[code]['ko'],
            'label': doc.get('label', key), 'state': state, 'scenes': scenes
        }
    return {'v': 1, 'note': '장면 카드가 있는 장. tools/scenes_index.py가 배포할 때 다시 만들어요.', 'chapters': chapters}


def main():
    data = chapter_index(DIR)
    target = DIR / 'index.json'
    output = json.dumps(data, ensure_ascii=False, indent=1) + '\n'
    if not target.exists() or target.read_text(encoding='utf-8') != output:
        with target.open('w', encoding='utf-8', newline='\n') as f:
            f.write(output)
    chapters = data['chapters']
    print(f'장 {len(chapters)}개 · 장면 {sum(len(c["scenes"]) for c in chapters.values())}개')


if __name__ == '__main__':
    main()
