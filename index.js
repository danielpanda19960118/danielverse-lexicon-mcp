#!/usr/bin/env node
'use strict';
/**
 * DanielVerse Lexicon MCP server (free, MIT code; data licences in LICENCES.md).
 * Offline stdio tools over a bundled 20,000-entry rewritten English lexicon:
 * lookup, batch lookup, IPA, synonyms, prefix search, idiom/collocation check,
 * wording-risk scan, brand-name pre-screen. No API key, no network calls.
 * Data honesty: definitions machine-rewritten from Princeton WordNet 3.0
 * glosses, IPA from CMUdict, ranking from wordfreq; review_status is
 * machine-rewritten-draft. No Oxford dictionary text, no Oxford affiliation.
 * Hosted API / rental tiers: https://danielverse-store.pages.dev/dictionary-mcp
 * Zero dependencies; stdio JSON-RPC. Logs to stderr only.
 */
const core = require('./lib/core.js');

const ann = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const wordList = { type: ['array', 'string'], items: { type: 'string' },
  description: 'Words as an array, or one string separated by commas/newlines. Max 500.' };

const TOOLS = [
  { name: 'lookup_word',
    description: 'Look up one English word in the bundled 20,000-entry rewritten lexicon: IPA, part of speech, rewritten definition, synonyms, category, frequency rank. Definitions are machine-rewritten drafts (WordNet-derived), not Oxford content.',
    inputSchema: { type: 'object', properties: { word: { type: 'string', description: 'Single headword, e.g. "hello".' } }, required: ['word'] },
    annotations: ann, run: a => core.lookupWord(a) },
  { name: 'batch_lookup',
    description: 'Batch dictionary lookup for up to 500 words at once, with found/not-found summary. Same bundled rewritten lexicon as lookup_word.',
    inputSchema: { type: 'object', properties: { words: wordList }, required: ['words'] },
    annotations: ann, run: a => core.batchLookup(a) },
  { name: 'get_ipa',
    description: 'IPA pronunciation lookup for up to 500 words (CMUdict-derived), with a needs-review queue for unknown words. Lookup only — no audio analysis, no speech scoring.',
    inputSchema: { type: 'object', properties: { words: wordList }, required: ['words'] },
    annotations: ann, run: a => core.getIpa(a) },
  { name: 'get_synonyms',
    description: 'Synonyms for one word from the bundled lexicon where available. Check register and context before substituting.',
    inputSchema: { type: 'object', properties: { word: { type: 'string' } }, required: ['word'] },
    annotations: ann, run: a => core.getSynonyms(a) },
  { name: 'search_lexicon',
    description: 'Prefix search over the 20,000 bundled headwords (e.g. query "lex" returns lexicon, lexical...). Limit 1-100, default 20.',
    inputSchema: { type: 'object', properties: {
      query: { type: 'string', description: 'Headword prefix.' },
      limit: { type: 'number', description: 'Max results, 1-100.' } }, required: ['query'] },
    annotations: ann, run: a => core.searchLexicon(a) },
  { name: 'idiom_check',
    description: 'IdiomCheck: scan English text for 24 common collocation errors (e.g. "discuss about", "make a photo") with suggestions, synonym alternatives, and lexicon coverage. Rule-pack check, not a full grammar proofreader.',
    inputSchema: { type: 'object', properties: { text: { type: 'string', description: 'English text to check.' } }, required: ['text'] },
    annotations: ann, run: a => core.idiomCheck(a) },
  { name: 'wording_risk',
    description: 'LexiconGuard: scan marketing/customer-support text for absolute claims, pressure language, and unverifiable superlatives (17 rules) with risk level and advice. Evidence aid only, not legal advice.',
    inputSchema: { type: 'object', properties: { text: { type: 'string', description: 'Text to scan.' } }, required: ['text'] },
    annotations: ann, run: a => core.wordingRisk(a) },
  { name: 'brand_prescreen',
    description: 'WordRisk: pre-screen up to 200 candidate brand/product names for negative substrings, generic endings, length/spelling flags, and existing-dictionary-word collisions. Not a trademark check and not legal advice.',
    inputSchema: { type: 'object', properties: { names: { type: ['array', 'string'], items: { type: 'string' },
      description: 'Candidate names as array or comma/newline string. Max 200.' } }, required: ['names'] },
    annotations: ann, run: a => core.brandPrescreen(a) },
];

function handle(msg) {
  const { id, method, params } = msg;
  const reply = result => ({ jsonrpc: '2.0', id, result });
  const fail = (code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });
  switch (method) {
    case 'initialize':
      return reply({ protocolVersion: params?.protocolVersion || '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'danielverse-lexicon-mcp', version: '1.0.0' },
        instructions: 'Offline English lexicon tools (20,000 rewritten entries, machine-rewritten-draft, no Oxford content). ' + core.DATA_NOTE });
    case 'ping': return reply({});
    case 'tools/list': return reply({ tools: TOOLS.map(({ run, ...t }) => t) });
    case 'tools/call': {
      const tool = TOOLS.find(t => t.name === params?.name);
      if (!tool) return fail(-32602, `Unknown tool: ${params?.name}`);
      try {
        const out = tool.run(params.arguments || {});
        return reply({ content: [{ type: 'text', text: JSON.stringify(out, null, 2) }], structuredContent: out, isError: false });
      } catch (e) {
        return reply({ content: [{ type: 'text', text: `Error: ${e.message}` }], isError: true });
      }
    }
    default:
      if (id === undefined) return null;
      return fail(-32601, `Method not found: ${method}`);
  }
}

if (require.main === module) {
  let buf = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', chunk => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line) continue;
      try { const out = handle(JSON.parse(line)); if (out) process.stdout.write(JSON.stringify(out) + '\n'); }
      catch (e) { console.error('danielverse-lexicon-mcp:', e.message); }
    }
  });
  console.error('danielverse-lexicon-mcp running on stdio');
}

module.exports = { TOOLS, handle };
