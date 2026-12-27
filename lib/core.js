'use strict';
const crypto = require('crypto');
const { lookup, lexiconSize, synonymsOf, coverage, loadLexicon } = require('./lexicon');

const DATA_NOTE = '20,000-entry rewritten lexicon (Princeton WordNet 3.0 glosses rewritten in new wording; CMUdict IPA; wordfreq ranking). Machine-rewritten draft, human review pending. No Oxford dictionary text; not affiliated with Oxford University Press.';

function finish(result) {
  result.lexiconSize = lexiconSize();
  result.dataNote = DATA_NOTE;
  result.receipt = crypto.createHash('sha256').update(JSON.stringify({ ...result, receipt: undefined })).digest('hex');
  return result;
}
function entryOut(e) {
  return e ? { word: e.headword, found: true, ipa: e.ipa, partOfSpeech: e.part_of_speech,
    definition: e.definition_rewritten, synonyms: synonymsOf(e), category: e.category,
    frequencyRank: Number(e.frequency_rank) || null, reviewStatus: e.review_status }
    : null;
}
function parseList(v, cap) {
  const raw = Array.isArray(v) ? v.join('\n') : String(v || '');
  return raw.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean).slice(0, cap);
}

function lookupWord({ word } = {}) {
  const e = lookup(word);
  return finish({ product: 'Dictionary MCP Lookup', verdict: e ? 'READY' : 'REVIEW',
    item: entryOut(e) || { word: String(word || '').toLowerCase(), found: false },
    limits: 'Bundled rewritten lexicon lookup only; not a substitute for a licensed dictionary where accuracy is contractual.' });
}
function batchLookup({ words } = {}) {
  const list = parseList(words, 500);
  const items = list.map(w => entryOut(lookup(w)) || { word: w.toLowerCase(), found: false, ipa: null, partOfSpeech: null, definition: null, synonyms: [] });
  const found = items.filter(i => i.found).length;
  return finish({ product: 'Dictionary MCP Lookup', score: list.length ? Math.round(found / list.length * 100) : 0,
    verdict: list.length && found === list.length ? 'READY' : 'REVIEW',
    wordCount: list.length, foundCount: found, notFound: items.filter(i => !i.found).map(i => i.word), items,
    limits: 'Bundled rewritten lexicon lookup only.' });
}
function getIpa({ words } = {}) {
  const list = parseList(words, 500);
  const items = list.map(w => { const e = lookup(w);
    return e ? { word: e.headword, ipa: e.ipa, partOfSpeech: e.part_of_speech, status: 'ready' }
             : { word: w.toLowerCase(), ipa: null, partOfSpeech: null, status: 'needs-review' }; });
  const ready = items.filter(i => i.status === 'ready').length;
  return finish({ product: 'PronunciationDesk', score: list.length ? Math.round(ready / list.length * 100) : 0,
    verdict: list.length && ready === list.length ? 'READY' : 'REVIEW', wordCount: list.length, readyCount: ready,
    needsReview: items.filter(i => i.status !== 'ready').map(i => i.word), items,
    limits: 'IPA lookup and review queue only. No audio analysis and no speech scoring.' });
}
function getSynonyms({ word } = {}) {
  const e = lookup(word);
  return finish({ product: 'Dictionary MCP Synonyms', verdict: e ? 'READY' : 'REVIEW',
    word: String(word || '').toLowerCase(), found: !!e, synonyms: synonymsOf(e),
    limits: 'Synonyms come from the bundled rewritten lexicon where available; check register and context before substituting.' });
}
function searchLexicon({ query, limit } = {}) {
  const q = String(query || '').trim().toLowerCase();
  const cap = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const hits = [];
  if (q) for (const [k, e] of loadLexicon()) {
    if (k.startsWith(q)) { hits.push(entryOut(e)); if (hits.length >= cap) break; }
  }
  return finish({ product: 'Dictionary MCP Search', verdict: hits.length ? 'READY' : 'REVIEW',
    query: q, count: hits.length, items: hits, limits: 'Prefix search over bundled headwords only.' });
}

const IDIOM_RULES = [
  ["take a decision","make a decision","Prefer 'make a decision' in general business English."],
  ["do a mistake","make a mistake","Use 'make' with 'mistake'."],
  ["discuss about","discuss","'Discuss' takes a direct object; drop 'about'."],
  ["depend of","depend on","Use 'depend on'."],
  ["in the other hand","on the other hand","Fixed phrase: 'on the other hand'."],
  ["make a photo","take a photo","Use 'take' with 'photo'."],
  ["do a party","have a party","Use 'have' with 'party'."],
  ["say me","tell me","Use 'tell' with a person object."],
  ["explain me","explain to me","'Explain' needs 'to' before a person."],
  ["married with","married to","Use 'married to'."],
  ["good in english","good at English","Use 'good at' for skills."],
  ["arrive to","arrive at / arrive in","Use 'arrive at' (place) or 'arrive in' (city/country)."],
  ["listen me","listen to me","'Listen' needs 'to'."],
  ["wait me","wait for me","'Wait' needs 'for' before a person."],
  ["make research","do research","Use 'do' with 'research'."],
  ["strong rain","heavy rain","Collocation: 'heavy rain'."],
  ["big traffic","heavy traffic","Collocation: 'heavy traffic'."],
  ["make a question","ask a question","Use 'ask' with 'question'."],
  ["open the light","turn on the light","Use 'turn on' for lights."],
  ["close the light","turn off the light","Use 'turn off' for lights."],
  ["since three years","for three years","Use 'for' with a duration."],
  ["informations","information","'Information' is uncountable."],
  ["advices","advice","'Advice' is uncountable."],
  ["furnitures","furniture","'Furniture' is uncountable."]];
function idiomCheck({ text } = {}) {
  const t = String(text || ''); const low = t.toLowerCase(); const issues = [];
  for (const [bad, good, note] of IDIOM_RULES) { let i = low.indexOf(bad);
    while (i !== -1) { issues.push({ found: bad, suggestion: good, note, severity: 'medium', position: i }); i = low.indexOf(bad, i + bad.length); } }
  const alternatives = {};
  for (const w of [...new Set(issues.map(x => x.found.split(' ').pop()))]) {
    const s = synonymsOf(lookup(w)); if (s.length) alternatives[w] = s.slice(0, 5); }
  return finish({ product: 'IdiomCheck', score: Math.max(0, 100 - 15 * issues.length),
    verdict: issues.length ? 'REVIEW' : 'READY', issueCount: issues.length, issues, alternatives, ...coverage(t),
    limits: 'Rule-pack collocation check plus lexicon coverage. Not a full grammar proofreader.' });
}

const RISK_RULES = [
  ["guaranteed","absolute-claim","Avoid unqualified guarantees; state conditions."],
  ["100% safe","absolute-claim","Absolute safety claims need evidence."],
  ["100%","absolute-claim","Absolute percentages need a source and scope."],
  ["risk-free","absolute-claim","Qualify or remove; few offers carry no risk."],
  ["no risk","absolute-claim","Qualify or remove."],
  ["never fails","absolute-claim","Absolute reliability claims need evidence."],
  ["act now","pressure","Pressure language may breach platform or consumer policy."],
  ["limited time","pressure","Only use with a real, stated deadline."],
  ["last chance","pressure","Only use if literally true."],
  ["everyone agrees","unverifiable","Unverifiable consensus claim."],
  ["best in the world","unverifiable","Superlatives need a cited comparison."],
  ["#1","unverifiable","Rankings need a cited source and date."],
  ["proven to cure","health-claim","Health efficacy claims need regulatory clearance."],
  ["instant results","efficacy","Time-to-result claims need evidence."],
  ["free money","financial-claim","Financial promises need terms and evidence."],
  ["secret trick","clickbait","Clickbait phrasing can trigger ad review."],
  ["miracle","efficacy","Miracle claims need evidence."]];
function wordingRisk({ text } = {}) {
  const t = String(text || ''); const low = t.toLowerCase(); const hits = [];
  for (const [term, category, advice] of RISK_RULES) { let i = low.indexOf(term);
    while (i !== -1) { hits.push({ term, category, advice, position: i }); i = low.indexOf(term, i + term.length); } }
  const risk = hits.length >= 3 ? 'high' : hits.length ? 'medium' : 'low';
  return finish({ product: 'LexiconGuard', score: Math.max(0, 100 - 20 * hits.length),
    verdict: risk === 'low' ? 'READY' : 'REVIEW', risk, hitCount: hits.length, hits, ...coverage(t),
    limits: 'Wording-risk evidence aid only. Not legal advice and not a compliance certification.' });
}

const NEGATIVE = ['scam','fail','dead','cheap','spam','fraud','fake','junk','toxic','hate'];
const GENERIC = ['global','best','pro','hub','ly','ify','labs','works','solutions'];
function brandPrescreen({ names } = {}) {
  const list = parseList(names, 200);
  const items = list.map(name => {
    const n = name.trim().toLowerCase(); const flags = [];
    for (const x of NEGATIVE) if (n.includes(x)) flags.push('negative-substring:' + x);
    for (const x of GENERIC) if (n.endsWith(x) && n.length > x.length) flags.push('generic-ending:' + x);
    if (n.length > 14) flags.push('long');
    if (n.length < 4) flags.push('very-short');
    if (/(.)\1\1/.test(n)) flags.push('triple-letter');
    if (/\d/.test(n)) flags.push('contains-digit');
    const vowels = (n.match(/[aeiou]/g) || []).length;
    if (n.length >= 5 && vowels / n.length < 0.2) flags.push('hard-to-say-low-vowels');
    const e = lookup(n);
    if (e) flags.push('existing-dictionary-word');
    return { name, score: Math.max(0, 100 - 20 * flags.length), flags,
      verdict: flags.length ? 'review' : 'promising',
      lexiconEntry: e ? { headword: e.headword, ipa: e.ipa, partOfSpeech: e.part_of_speech, definition: e.definition_rewritten } : null };
  });
  return finish({ product: 'WordRisk', score: items.length ? Math.round(items.reduce((a, i) => a + i.score, 0) / items.length) : 0,
    verdict: items.some(i => i.verdict === 'review') ? 'REVIEW' : 'READY', nameCount: items.length, items,
    limits: 'Wording pre-screen only. No trademark, domain, or legal data is checked; not trademark clearance and not legal advice.' });
}

module.exports = { DATA_NOTE, lookupWord, batchLookup, getIpa, getSynonyms, searchLexicon, idiomCheck, wordingRisk, brandPrescreen };
