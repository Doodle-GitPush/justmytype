# Font recommendations for coding agents

Run the offline matcher from the repository. It requires Node.js, no API key or running server.

```sh
node scripts/recommend-fonts.mjs --brief "An elegant editorial architecture website" --project website --language latin --limit 3
```

Supported options: `--project website|product|editorial|brand`, `--mood any|editorial|tech|playful|luxury|retro`, `--language` (see `--help` and the exported LANGUAGES list), `--limit` (1–20), `--lockedHeading "Font Name"`, and `--lockedBody "Font Name"`. Quote multiword arguments. Paths resolve relative to the script, so it works from other directories too.

Stdout contains a JSON object with `schemaVersion: 1`, `pairs`, and `warnings`. Each pair includes heading/body family names, available weights, a Google Fonts stylesheet URL, starter CSS, relative rank score, reasons, and resolved requirements. Errors go to stderr with exit code 1; no matches produces empty pairs and exit code 2. Do not replace missing results with unrelated fonts silently.

Use the first pair as a starting point; inspect alternatives against the project's real content. Include the stylesheet and CSS in the project, then verify fonts actually load. Both faces must cover the requested language subset, but subsets do not guarantee every character. Verify exact glyphs and licenses before delivery. Uploaded and locally bundled fonts are excluded from this portable handoff.

The UI's Match a brief dialog calls the same pure ranking function (`src/lib/recommendations.mjs`). Its Agent JSON button copies a single pair payload with the same versioned fields. UI filters and locked fonts also constrain recommendations.

This is rule-based ranking, not an AI service. The brief is read for tones, subjects and styles (`src/lib/briefLexicon.mjs`), including negated ones; `requirements.heard` lists what was found, and `requirements.mood` the nearest mood, which an explicit mood overrides. Fonts are compared with those using `public/font-character.json`, built from the hand-assessed tags in Google's open fonts repository. Scores combine that fit with drawing quality, project, structural contrast, known-good pairings, available styles and a small popularity prior. Scores are relative ranking values, never confidence percentages. Body candidates must be text faces with regular weight; display-only body fonts are excluded. Shortlists prefer distinct headings and bodies. Unsupported or impossible requirements are reported rather than relaxed.

There is no hosted HTTP endpoint or MCP server in this version. Agents with repository access can run the CLI; other agents can consume JSON copied by a designer. A hosted adapter can call the same pure function later without changing the output contract.
