import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addChinese, targetOf } from '../lib/language.ts';

const ORIGIN = 'https://rei.ayanami.date';
const list = () => ({ languages: [{ id: 'ja', label: '日本語' }, { id: 'en', label: 'English', fallback: true }] });
const offer = { parts: ['ui', 'story'] as const, fallback: 'ja' as const };
const add = (index: unknown, options: object = {}, preferred = 'en-US') => addChinese(index, { ...offer, parts: [...offer.parts], ...options }, preferred) as any;

test('只认语言列表和中文文件', () => {
  const target = (path: string) => targetOf(new URL(path, `${ORIGIN}/`), ORIGIN);
  assert.equal(target('data/lang/index.json'), 'index');
  assert.equal(target('data/lang/zh-CN.json'), 'story');
  assert.equal(target('data/lang/zh-CN-ui.json'), 'ui');
  assert.equal(target('data/lang/zh-CN-ds.json'), 'ds');
  assert.equal(target('data/lang/zh-CN-quiz.json'), 'quiz');
  for (const other of ['data/lang/en.json', 'data/lang/zh-CN-x.json', 'data/items.json', 'https://example.com/data/lang/index.json']) assert.equal(target(other), null);
});

test('追加中文，不改动其他语言', () => {
  const { languages } = add(list());
  assert.deepEqual(languages.slice(0, 2), list().languages);
  assert.equal(languages[2].id, 'zh-CN');
  assert.equal(languages[2].rest, undefined);
  assert.equal(add(list(), { fallback: 'en' }).languages[2].rest, 'en');
});

test('zh-TW 等浏览器默认进入中文', () => {
  const marked = (preferred: string) => add(list(), {}, preferred).languages.filter((language: any) => language.fallback).map(({ id }: any) => id);
  assert.deepEqual(marked('zh-TW'), ['zh-CN']);
  assert.deepEqual(marked('fr'), ['en']);
});

test('游戏自带中文或列表格式变化时不介入', () => {
  assert.equal(add({ languages: [{ id: 'ja' }, { id: 'zh-CN' }] }), null);
  for (const odd of [null, {}, [], { languages: [] }, { languages: [{}] }]) assert.equal(add(odd), null);
});
