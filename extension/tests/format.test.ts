import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PARTS, compareVersions, parseManifest, parseTexts } from '../lib/format.ts';

const manifest = (): any => ({
  schema: 1,
  version: '1.2.3',
  updatedAt: '2026-12-24',
  resources: Object.fromEntries(PARTS.map((part) => [part, { file: `locales/zh-CN/${part}.json`, sha256: 'a'.repeat(64), bytes: 10, count: 1, total: 2 }])),
});

test('拒绝不合格的版本清单', () => {
  assert.equal(parseManifest(manifest()).version, '1.2.3');
  const wrong: ((value: any) => void)[] = [
    (value) => { value.schema = 2; },
    (value) => { value.version = '1.0'; },
    (value) => { delete value.resources.ds; },
    (value) => { value.resources.ui.file = 'https://example.com/x.json'; },
    (value) => { value.resources.ui.file = '../ui.json'; },
    (value) => { value.resources.ui.sha256 = 'x'; },
    (value) => { value.resources.ui.bytes = 2 ** 30; },
  ];
  for (const spoil of wrong) {
    const value = manifest();
    spoil(value);
    assert.throws(() => parseManifest(value));
  }
});

test('语言资源只能是文本', () => {
  assert.deepEqual(parseTexts('{"a":"x","b":["y","z"]}'), { a: 'x', b: ['y', 'z'] });
  for (const wrong of ['[]', 'null', '{"a":1}', '{"a":[]}', '{"a":[{}]}', '<html>']) assert.throws(() => parseTexts(wrong));
});

test('版本按数字比较', () => {
  assert.ok(compareVersions('0.10.0', '0.9.9') > 0);
  assert.ok(compareVersions('1.0.0', '1.0.1') < 0);
  assert.equal(compareVersions('1.2.3', '1.2.3'), 0);
});
