// Tests for the pure helpers in src/briefing.ts: the markdown builder and where it goes in the daily note.
import test from "node:test";
import assert from "node:assert/strict";
import lumantir from "../out/lumantir.js";
import briefing from "../out/briefing.js";
import { KEY, nodeFetch, startFake } from "./fake-server.mjs";

const { Lumantir } = lumantir;
const { briefingToMarkdown, addBriefingToNote, hasBriefing, marker, dailyNotePath, parentFolders, escapeMd, isoDate } = briefing;

async function report() {
  const s = await startFake();
  try {
    return await new Lumantir({ apiKey: KEY, baseUrl: s.url, fetch: nodeFetch }).briefing();
  } finally {
    await s.close();
  }
}

test("briefingToMarkdown builds the dated callout with the 5 sections", async () => {
  const out = briefingToMarkdown(await report(), "2026-12-05");
  const lines = out.split("\n");
  assert.equal(lines[0], "<!-- lumantir-briefing:2026-12-05 -->");
  assert.equal(lines[1], "> [!lumantir] L U M A N T I R · Shipping slows near two straits");
  for (const t of ["RISK 3/5", "HOTTEST CONFLICTS", "MARKETS, 1 MONTH", "WHAT TO WATCH", "TRACK RECORD"]) assert.ok(out.includes(`> **${t}**`), t);
  assert.ok(out.includes("> - Alpha: more war in 3 months (64%)"));
  assert.ok(out.includes("> - Red Sea crossings"));
  assert.ok(out.includes("> ● live · updated 2026-12-05T09:00:00Z · [lumantir.com](https://lumantir.com)"));
  assert.ok(lines.slice(1).every((l) => l.startsWith(">")), "every line after the marker stays inside the callout");
  assert.ok(!out.includes("SHOULD NEVER"));
});

test("escapes links, tags and formatting but keeps plain text readable", () => {
  assert.equal(escapeMd("[[Note]] #tag # x 64% *b* a|b $x$ ==h== %%c%%"), String.raw`\[\[Note\]\] \#tag # x 64% \*b\* a\|b \$x\$ \==h\== \%%c\%%`);
  const evil = { kind: "briefing", subject: "x", headline: "<script>[[x]]", sections: [{ key: "a", title: "t", text: "line\nbreak", points: [], locked: false }], updatedAt: null };
  const out = briefingToMarkdown(evil, "2026-12-05");
  assert.ok(out.includes(String.raw`\<script>\[\[x\]\]`));
  assert.ok(out.includes("> **T** · line break"));
});

test("adds under a new heading at the end, once per day", async () => {
  const block = briefingToMarkdown(await report(), "2026-12-05");
  const first = addBriefingToNote("# Friday\n\nSome notes.\n", "Lumantir briefing", block, "2026-12-05");
  assert.ok(first.startsWith("# Friday\n\nSome notes.\n\n## Lumantir briefing\n\n<!-- lumantir-briefing:2026-12-05 -->"));
  assert.ok(first.endsWith("lumantir.com)\n"));
  assert.equal(addBriefingToNote(first, "Lumantir briefing", block, "2026-12-05"), first);
  assert.ok(hasBriefing(first, "2026-12-05") && !hasBriefing(first, "2026-12-06"));
  assert.equal(addBriefingToNote("", "Lumantir briefing", "B", "d"), "## Lumantir briefing\n\nB\n");
});

test("adds at the end of an existing heading's section, before the next heading", () => {
  const note = "# Day\n\n## Lumantir briefing\n\nold line\n\n\n## Tasks\n\n- [ ] one\n";
  const out = addBriefingToNote(note, "Lumantir briefing", `${marker("d")}\nB`, "d");
  assert.equal(out, `# Day\n\n## Lumantir briefing\n\nold line\n\n${marker("d")}\nB\n\n## Tasks\n\n- [ ] one\n`);
  assert.equal(addBriefingToNote(out, "Lumantir briefing", `${marker("d")}\nB`, "d"), out);
  const sub = addBriefingToNote("## Lumantir briefing\n### sub\ntext", "## Lumantir briefing", "B", "d");
  assert.equal(sub, "## Lumantir briefing\n### sub\ntext\n\nB\n");
});

test("daily note paths", () => {
  assert.equal(dailyNotePath("", "2026-12-05"), "2026-12-05.md");
  assert.equal(dailyNotePath("Journal/", "2026/12/2026-12-05"), "Journal/2026/12/2026-12-05.md");
  assert.equal(dailyNotePath("/Daily", "2026-12-05.md"), "Daily/2026-12-05.md");
  assert.deepEqual(parentFolders("Journal/2026/12/2026-12-05.md"), ["Journal", "Journal/2026", "Journal/2026/12"]);
  assert.deepEqual(parentFolders("2026-12-05.md"), []);
  assert.equal(isoDate(new Date(2026, 11, 5)), "2026-12-05");
});
