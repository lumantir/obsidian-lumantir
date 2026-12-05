/**
 * Pure helpers for the plugin: the briefing as markdown and where it goes in the daily note.
 * No `obsidian` import, so they are unit-testable with node:test.
 */
import { Report, Section, asText } from "./lumantir";

export const DEFAULT_HEADING = "Lumantir briefing";
export const DEFAULT_FORMAT = "YYYY-MM-DD";

/** The hidden line that marks a day's briefing, so the same day is never added twice. */
export function marker(date: string): string {
  return `<!-- lumantir-briefing:${date} -->`;
}

/** True when the note already has the briefing for this date. */
export function hasBriefing(content: string, date: string): boolean {
  return content.includes(marker(date));
}

/** Escape characters Obsidian would read as links, tags, tables or formatting. */
export function escapeMd(text: unknown): string {
  return asText(text ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/([`*_[\]<|$])/g, "\\$1")
    .replace(/#(?=[^\s#])/g, "\\#")
    .replace(/(%%|==|~~)/g, (m) => `\\${m[0]}${m[1]}`)
    .replace(/\r?\n/g, " ");
}

/** Local calendar date as YYYY-MM-DD. */
export function isoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function sectionLines(s: Section): string[] {
  const head = `**${escapeMd(s.title.toUpperCase())}**`;
  const lines = [s.text ? `${head} · ${escapeMd(s.text)}` : head];
  for (const p of s.points) lines.push(`- ${escapeMd(p)}`);
  return lines;
}

/**
 * Today's briefing as an Obsidian callout (styled orange by the plugin's styles.css; plain quote elsewhere).
 * `date` is the day it belongs to, used for the no-duplicate marker.
 */
export function briefingToMarkdown(report: Report, date: string = isoDate(new Date())): string {
  const lines: string[] = [marker(date), `> [!lumantir] L U M A N T I R · ${escapeMd(report.headline)}`];
  for (const s of report.sections) {
    if (!s.text && !s.points.length) continue;
    lines.push(">");
    for (const l of sectionLines(s)) lines.push(`> ${l}`);
  }
  lines.push(">");
  const updated = report.updatedAt ? `updated ${escapeMd(report.updatedAt)} · ` : "";
  lines.push(`> ● live · ${updated}[lumantir.com](https://lumantir.com)`);
  return lines.join("\n");
}

function headingLevel(line: string): number {
  const m = line.match(/^(#{1,6})\s/);
  return m ? m[1].length : 0;
}

/**
 * Put `block` under `## heading` in `content`.
 * - If the day's marker is already there, the note is returned unchanged.
 * - If the heading exists, the block goes at the end of that heading's section.
 * - Otherwise the heading and the block are appended at the end of the note.
 */
export function addBriefingToNote(content: string, heading: string, block: string, date: string): string {
  if (hasBriefing(content, date)) return content;
  const title = (heading || DEFAULT_HEADING).trim().replace(/^#+\s*/, "");
  const lines = content.split("\n");
  const at = lines.findIndex((l) => headingLevel(l) > 0 && l.replace(/^#+\s*/, "").trim() === title);
  if (at >= 0) {
    const level = headingLevel(lines[at]);
    let end = lines.length;
    for (let i = at + 1; i < lines.length; i++) {
      const lv = headingLevel(lines[i]);
      if (lv > 0 && lv <= level) {
        end = i;
        break;
      }
    }
    // Trim blank lines at the end of the section, then add the block with one blank line around it.
    let last = end;
    while (last > at + 1 && lines[last - 1].trim() === "") last--;
    const before = lines.slice(0, last);
    const after = lines.slice(end);
    const out = [...before, "", block, ...(after.length ? ["", ...after] : [""])];
    return out.join("\n");
  }
  const trimmed = content.replace(/\s+$/, "");
  const sep = trimmed ? "\n\n" : "";
  return `${trimmed}${sep}## ${title}\n\n${block}\n`;
}

/** "Journal/2026/2026-12-05.md" from a folder and a file name (which may contain folders of its own). */
export function dailyNotePath(folder: string, name: string): string {
  const parts = [...(folder || "").split("/"), ...name.split("/")].map((p) => p.trim()).filter((p) => p && p !== ".");
  const path = parts.join("/");
  return path.toLowerCase().endsWith(".md") ? path : `${path}.md`;
}

/** Folders that must exist before the note at `path` can be created, outermost first. */
export function parentFolders(path: string): string[] {
  const parts = path.split("/").slice(0, -1);
  return parts.map((_, i) => parts.slice(0, i + 1).join("/"));
}
