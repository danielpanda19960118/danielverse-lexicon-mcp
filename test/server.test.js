'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { handle, TOOLS } = require('../index.js');
const { lexiconSize } = require('../lib/lexicon.js');

const call = (name, args) => handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }).result.structuredContent;

test('lexicon has exactly 20000 entries', () => assert.strictEqual(lexiconSize(), 20000));
test('initialize + tools/list exposes 8 tools', () => {
  const init = handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } });
  assert.strictEqual(init.result.serverInfo.name, 'danielverse-lexicon-mcp');
  const list = handle({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.strictEqual(list.result.tools.length, 8);
  assert.strictEqual(TOOLS.length, 8);
});
test('lookup_word found + honest note', () => {
  const r = call('lookup_word', { word: 'hello' });
  assert.strictEqual(r.lexiconSize, 20000);
  assert.match(r.dataNote, /No Oxford/);
  assert.ok(r.receipt.length === 64);
});
test('batch_lookup + notFound', () => {
  const r = call('batch_lookup', { words: ['hello', 'zzzznotaword'] });
  assert.strictEqual(r.wordCount, 2);
  assert.ok(r.notFound.includes('zzzznotaword'));
});
test('get_ipa ready/needs-review', () => {
  const r = call('get_ipa', { words: 'hello, zzzznotaword' });
  assert.strictEqual(r.wordCount, 2);
  assert.ok(r.needsReview.includes('zzzznotaword'));
  assert.match(r.limits, /no speech scoring/i);
});
test('get_synonyms + search_lexicon', () => {
  const s = call('get_synonyms', { word: 'big' });
  assert.strictEqual(s.word, 'big');
  const q = call('search_lexicon', { query: 'lex', limit: 5 });
  assert.ok(q.count >= 1 && q.count <= 5);
});
test('idiom_check flags collocation', () => {
  const r = call('idiom_check', { text: 'Please discuss about the plan and make a photo.' });
  assert.strictEqual(r.verdict, 'REVIEW');
  assert.ok(r.issueCount >= 2);
});
test('wording_risk flags absolute claims', () => {
  const r = call('wording_risk', { text: 'Guaranteed 100% safe, act now, best in the world!' });
  assert.strictEqual(r.risk, 'high');
  assert.match(r.limits, /Not legal advice/);
});
test('brand_prescreen flags dictionary word', () => {
  const r = call('brand_prescreen', { names: ['hello', 'Zylora'] });
  assert.strictEqual(r.nameCount, 2);
  assert.ok(r.items[0].flags.includes('existing-dictionary-word'));
  assert.match(r.limits, /not trademark clearance/i);
});
test('unknown tool errors', () => {
  const r = handle({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'nope', arguments: {} } });
  assert.strictEqual(r.error.code, -32602);
});
