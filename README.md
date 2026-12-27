# DanielVerse Lexicon MCP — 20,000-Entry English Dictionary for AI Agents

![DanielVerse Lexicon MCP banner](assets/banner.png)

Free, offline [Model Context Protocol](https://modelcontextprotocol.io) server
(stdio, zero dependencies, no API key, no network calls) that gives AI agents
English dictionary lookup, IPA pronunciation, synonyms, idiom/collocation
checking, wording-risk scanning, and brand-name pre-screening over a bundled
20,000-entry lexicon.

## Install

```json
{
  "mcpServers": {
    "danielverse-lexicon": {
      "command": "npx",
      "args": ["-y", "danielverse-lexicon-mcp"]
    }
  }
}
```

Requires Node.js >= 18. The server runs locally on your machine over stdio;
a hosted directory cannot and does not need to deploy it for you.

## Tools

| Tool | What it does |
|---|---|
| `lookup_word` | One word: IPA, part of speech, rewritten definition, synonyms, category, frequency rank |
| `batch_lookup` | Up to 500 words at once, found/not-found summary |
| `get_ipa` | IPA for up to 500 words + needs-review queue for unknown words |
| `get_synonyms` | Synonyms for one word where available |
| `search_lexicon` | Prefix search over the 20,000 headwords |
| `idiom_check` | 24 collocation rules (e.g. "discuss about" → "discuss") + lexicon coverage |
| `wording_risk` | 17 absolute-claim / pressure / unverifiable-claim rules with risk level |
| `brand_prescreen` | Up to 200 candidate names: negative substrings, generic endings, existing-dictionary-word flag |

Every result includes `lexiconSize`, a `dataNote`, honest `limits`, and a
SHA-256 `receipt` of the result payload.

## Data honesty — read this

- Definitions were **machine-rewritten in new wording from Princeton WordNet
  3.0 glosses**; IPA was converted from the CMU Pronouncing Dictionary;
  frequency ranking comes from wordfreq. Full notices: [LICENCES.md](LICENCES.md).
- Every entry is marked `review_status=machine-rewritten-draft`. Human review
  is still pending, so treat definitions as drafts, not contractual accuracy.
- **No Oxford dictionary content is included, and this project is not
  affiliated with Oxford University Press.** It is not a substitute for a
  licensed dictionary where accuracy is contractual.
- `get_ipa` is lookup only: no audio analysis, no speech scoring.
- `brand_prescreen` checks wording only: no trademark, domain, or legal data,
  not trademark clearance, not legal advice.
- `wording_risk` is an evidence aid, not legal advice or compliance certification.
- `idiom_check` is a rule pack plus coverage, not a full grammar proofreader.

## Hosted API and rental tiers

The same lexicon powers the hosted DanielVerse Lexicon API
(https://danielverse-lexicon-api.pages.dev) and the Dictionary MCP /
IdiomCheck / LexiconGuard / PronunciationDesk / WordRisk rentals
($499 / $999 / $1,999 per month, 14-day $499 pilot credited to month one):
https://danielverse-store.pages.dev/dictionary-mcp

## Development

```bash
node --test test/server.test.js   # 10 tests, incl. lexiconSize === 20000
node index.js                     # stdio server; logs to stderr
```

Code: MIT (see LICENSE). Bundled data: see LICENCES.md.
Author: Chenghan Yang (DanielVerse), Taiwan.
