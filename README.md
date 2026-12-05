<p align="center">
  <img src="https://raw.githubusercontent.com/lumantir/claude-plugin/main/lumantir/.claude-plugin/icon.png" width="88" alt="Lumantir">
</p>

<h1 align="center">L U M A N T I R</h1>
<p align="center"><b>The whole world, live, in your daily note.</b><br><sub>We compute the future.</sub></p>

<p align="center">
  <a href="https://lumantir.com/en/agente/"><img alt="Get your key" src="https://img.shields.io/badge/get%20your%20key-lumantir.com-F0A019?style=flat-square&labelColor=0F0E0D"></a>
  <img alt="Obsidian" src="https://img.shields.io/badge/obsidian-1.4%2B-FAFAF9?style=flat-square&labelColor=0F0E0D">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-85827C?style=flat-square&labelColor=0F0E0D">
</p>

```text
2026-12-05.md
─────────────────────────────────────────────────────────────────────────────
## Lumantir briefing

╭─ ◉ L U M A N T I R · Shipping slows near two straits ───────────────────╮
│                                                                         │
│  RISK 3/5 · Risk 3 of 5: elevated. Shipping slows near two straits.     │
│  • Food prices: level 7 of 10                                           │
│  • Sea traffic: level 6 of 10                                           │
│                                                                         │
│  HOTTEST CONFLICTS · Slightly more war in 3 months (58%).               │
│  • Alpha: more war in 3 months (64%)                                    │
│  • Beta: more war in 3 months (55%)                                     │
│  • Gamma: less war in 3 months (61%)                                    │
│                                                                         │
│  MARKETS, 1 MONTH · Gold: up in 1 month (62%). Oil: down (57%).         │
│  • Gold: up (62% up)                                                    │
│  • Oil: down (57% not up)                                               │
│                                                                         │
│  WHAT TO WATCH                                                          │
│  • Red Sea crossings                                                    │
│  • Oil above its 3-month range                                          │
│                                                                         │
│  TRACK RECORD · 12 forecasts scored so far: the Oracle 0.180, the       │
│  market 0.210 (lower is better).                                        │
│                                                                         │
│  ● live · updated 2026-12-05T09:00:00Z · lumantir.com                   │
╰─────────────────────────────────────────────────────────────────────────╯
```

<sub>Example from sample data. Your numbers are live. The briefing is a callout that shows in the brand orange.</sub>

## Install

1. In Obsidian, open **Settings → Community plugins → Browse**, search for **Lumantir** and install it.
2. Copy your `lum_...` key from **[lumantir.com/en/agente](https://lumantir.com/en/agente/)**.
3. Open **Settings → Lumantir** and paste the key.

Manual install: copy `main.js`, `manifest.json` and `styles.css` from the latest release into `<your vault>/.obsidian/plugins/lumantir/`.

## Commands

| Command | What you get |
|---|---|
| **Insert today's briefing** | Today in 5 short answers, at the cursor: risk, hottest conflicts, markets, what to watch, the track record. |
| **Add briefing to today's daily note** | Finds or creates today's daily note and adds the briefing under `## Lumantir briefing`. Run it twice and nothing is duplicated. |

## Settings

| Setting | Default | What it does |
|---|---|---|
| API key | — | Your `lum_...` key. |
| Daily notes folder | vault root | Used only when the core **Daily notes** plugin is off; notes are named `YYYY-MM-DD.md`. With Daily notes on, its folder and date format are used. |
| Heading | `Lumantir briefing` | The heading the briefing goes under. |
| Add on startup | off | Once a day, when Obsidian opens, add the briefing to today's daily note. |

A new daily note is created empty (Daily notes templates are not applied); the briefing goes at the end of an existing one.

## How it works

Every call goes to `https://lumantir.com/mcp` over HTTPS with your key, through Obsidian's own request API (desktop and mobile). Nothing else is collected. A briefing uses 4 of your plan's daily requests (the entry plan allows 50 a day and 5 a minute).

## Development

```bash
npm install
npm run dev       # rebuilds main.js on save
npm run build     # type-check and production main.js
npm test          # compiles the client and the markdown builder, then runs node:test
```

The tests run against a local fake server; no key needed. `src/lumantir.ts` is a small single-file client with no dependencies; `src/briefing.ts` builds the markdown and places it in the note, tested without Obsidian.

Releases: bump with `npm version patch` (updates `manifest.json` and `versions.json`), then push a tag with the bare version number (`0.1.1`); the release workflow attaches `main.js`, `manifest.json` and `styles.css`.

## License

MIT for this code. The answers belong to Lumantir and follow the [terms of use](https://lumantir.com/en/agente/#termos): personal or internal use, no resale, no model training.

---

<p align="center">
<a href="https://lumantir.com">lumantir.com</a> · <a href="https://x.com/Lumantir">X</a> · <a href="https://www.instagram.com/lumantirtech">Instagram</a> · <a href="https://www.youtube.com/@lumantir">YouTube</a>
</p>
