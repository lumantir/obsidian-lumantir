# Changelog

## 0.1.2

- Typed server answers: every JSON value is narrowed before use (no `any`, no unsafe member access or calls).
- Settings show up in Obsidian's settings search on 1.13+ (`getSettingDefinitions()`), with the same rows on older versions.
- No `globalThis`: the client gets its fetch from the plugin (built on Obsidian's `requestUrl`).
- Release files (`main.js`, `manifest.json`, `styles.css`) carry GitHub build provenance attestations.
- Lint with the official `eslint-plugin-obsidianmd` rules (`npm run lint`).

## 0.1.1

- Stricter types for the community directory review: no `any`, no disabled lint rules, safe `TFile` check.

## 0.1.0

- Insert today's briefing at the cursor, or add it to today's daily note under a heading, once per day.
- Optional add on startup. Brand-orange callout.
