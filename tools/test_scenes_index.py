"""python tools/test_scenes_index.py"""
import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from scenes_index import chapter_index


class SceneIndexTest(unittest.TestCase):
    def test_updates(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root/'canon.json').write_text(json.dumps({
                'books': [{'code': 'AMO', 'ko': '아모스', 'chapters': 9}]
            }), encoding='utf-8')
            folder = root/'scenes'
            folder.mkdir()
            (folder/'index.json').write_text('{}', encoding='utf-8')
            (folder/'amo-004_duet.json').write_text('{}', encoding='utf-8')
            doc = {'book': 'AMO', 'ch': '4', 'key': 'amo-004', 'scenes': [
                {'id': 'amo-004-1', 'title': '처음', 'ref': '4:1~3', 'vs': [1, 2, 3]},
                {'id': 'amo-004-2', 'title': '다음', 'ref': '4:4~7', 'vs': [4, 7]}
            ]}
            def build():
                (folder/'amo-004.json').write_text(json.dumps(doc), encoding='utf-8')
                return chapter_index(folder)['chapters']

            chapter = build()['AMO.4']
            self.assertEqual(chapter['bookName'], '아모스')
            self.assertEqual([s['vs'] for s in chapter['scenes']], [[1, 3], [4, 7]])
            doc['scenes'].pop(0)
            doc['scenes'][0].update(title='수정', ref='4:8', vs=[8])
            self.assertEqual(build()['AMO.4']['scenes'], [
                {'id': 'amo-004-2', 'title': '수정', 'ref': '4:8', 'vs': [8, 8]}])
            doc['state'] = 'private'
            self.assertEqual(build(), {})
            (folder/'amo-004.json').unlink()
            self.assertEqual(chapter_index(folder)['chapters'], {})


if __name__ == '__main__':
    unittest.main()
