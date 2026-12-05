import {
  App,
  Editor,
  MarkdownView,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
  SettingDefinitionItem,
  TFile,
  moment,
  normalizePath,
  requestUrl,
} from "obsidian";
import { FetchLike, KEY_URL, Lumantir, LumantirError, Report } from "./lumantir";
import { DEFAULT_FORMAT, DEFAULT_HEADING, addBriefingToNote, briefingToMarkdown, dailyNotePath, hasBriefing, parentFolders } from "./briefing";

const LOGO_URL = "https://raw.githubusercontent.com/lumantir/claude-plugin/main/lumantir/.claude-plugin/icon.png";

interface LumantirSettings {
  apiKey: string;
  folder: string;
  heading: string;
  autoInsert: boolean;
  /** Last day the auto-insert ran (YYYY-MM-DD in the note's format), so it runs once per day. */
  lastAutoDay: string;
}

const DEFAULTS: LumantirSettings = { apiKey: "", folder: "", heading: DEFAULT_HEADING, autoInsert: false, lastAutoDay: "" };

/** The parts of Obsidian's internal plugin registry that the core Daily Notes settings live in. */
interface CorePlugin {
  enabled?: boolean;
  instance?: { options?: unknown };
}
interface AppWithInternals {
  internalPlugins?: { getPluginById?: (id: string) => CorePlugin | undefined; plugins?: Record<string, CorePlugin> };
}

/** The one part of Obsidian's bundled moment used here, typed locally so it does not depend on moment's own typings. */
interface DateFormatter {
  format(format: string): string;
}

interface DailyNotesOptions {
  folder?: string;
  format?: string;
}

/** Obsidian's requestUrl shaped like fetch, so the client stays the same everywhere (and works on mobile). */
const obsidianFetch: FetchLike = async (url, init) => {
  const headers: Record<string, string> = {};
  let contentType: string | undefined;
  for (const [k, v] of Object.entries(init.headers)) {
    if (k.toLowerCase() === "content-type") contentType = v;
    else headers[k] = v;
  }
  const r = await requestUrl({ url, method: init.method, headers, body: init.body, contentType, throw: false });
  const lower: Record<string, string> = {};
  for (const [k, v] of Object.entries(r.headers || {})) lower[k.toLowerCase()] = String(v);
  return {
    status: r.status,
    headers: { get: (name: string) => lower[name.toLowerCase()] ?? null },
    text: () => Promise.resolve(r.text),
  };
};

export default class LumantirPlugin extends Plugin {
  settings: LumantirSettings = { ...DEFAULTS };
  private running: Promise<Report> | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.addCommand({
      id: "insert-briefing",
      name: "Insert today's briefing",
      editorCallback: async (editor: Editor) => {
        const report = await this.fetchBriefing();
        if (!report) return;
        editor.replaceSelection(briefingToMarkdown(report, this.today().iso) + "\n");
      },
    });

    this.addCommand({
      id: "add-briefing-to-daily-note",
      name: "Add briefing to today's daily note",
      callback: () => void this.addToDailyNote(true),
    });

    this.addSettingTab(new LumantirSettingTab(this.app, this));

    this.app.workspace.onLayoutReady(() => {
      if (!this.settings.autoInsert || !this.settings.apiKey) return;
      const day = this.today().iso;
      if (this.settings.lastAutoDay === day) return;
      void this.addToDailyNote(false).then(async (ok) => {
        if (ok) {
          this.settings.lastAutoDay = day;
          await this.saveSettings();
        }
      });
    });
  }

  async loadSettings(): Promise<void> {
    this.settings = { ...DEFAULTS, ...((await this.loadData()) as Partial<LumantirSettings> | null) };
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  /** Today's date in ISO form and as the daily note's file name. */
  private today(): { iso: string; path: string } {
    const now = (moment as unknown as () => DateFormatter)();
    const core = this.dailyNotesOptions();
    const format = (core?.format || "").trim() || DEFAULT_FORMAT;
    const folder = core ? core.folder || "" : this.settings.folder;
    return { iso: now.format("YYYY-MM-DD"), path: normalizePath(dailyNotePath(folder, now.format(format))) };
  }

  /** The core Daily Notes settings, when that plugin is on. */
  private dailyNotesOptions(): DailyNotesOptions | null {
    const internal = (this.app as unknown as AppWithInternals).internalPlugins;
    const plugin = internal?.getPluginById?.("daily-notes") ?? internal?.plugins?.["daily-notes"];
    if (!plugin?.enabled) return null;
    const options = plugin.instance?.options;
    return options && typeof options === "object" ? options : {};
  }

  private client(): Lumantir {
    return new Lumantir({ apiKey: this.settings.apiKey, fetch: obsidianFetch, userAgent: `obsidian-lumantir/${this.manifest.version}` });
  }

  /** One briefing at a time; shows a notice on failure and returns null. */
  async fetchBriefing(): Promise<Report | null> {
    if (!this.settings.apiKey) {
      new Notice(`Add your Lumantir key in Settings → Lumantir. Get one at ${KEY_URL}`, 8000);
      return null;
    }
    try {
      this.running ??= this.client().briefing();
      return await this.running;
    } catch (e) {
      const msg = e instanceof LumantirError || e instanceof Error ? e.message : String(e);
      new Notice(`Lumantir: ${msg}`, 8000);
      return null;
    } finally {
      this.running = null;
    }
  }

  /** Find or create today's daily note and add the briefing under the heading, once per day. */
  async addToDailyNote(open: boolean): Promise<boolean> {
    const { iso, path } = this.today();
    const vault = this.app.vault;
    let file = vault.getAbstractFileByPath(path);
    if (file instanceof TFile && hasBriefing(await vault.read(file), iso)) {
      if (open) {
        new Notice("Today's briefing is already in the daily note.");
        await this.app.workspace.getLeaf(false).openFile(file);
      }
      return true;
    }
    const report = await this.fetchBriefing();
    if (!report) return false;
    const block = briefingToMarkdown(report, iso);

    if (!(file instanceof TFile)) {
      for (const folder of parentFolders(path)) {
        if (!vault.getAbstractFileByPath(folder)) await vault.createFolder(folder);
      }
      file = await vault.create(path, "");
    }
    if (!(file instanceof TFile)) return false;
    const note = file;
    await vault.process(note, (content) => addBriefingToNote(content, this.settings.heading, block, iso));
    if (open) {
      const active = this.app.workspace.getActiveViewOfType(MarkdownView);
      if (active?.file?.path !== note.path) await this.app.workspace.getLeaf(false).openFile(note);
      new Notice("Lumantir briefing added.");
    }
    return true;
  }
}

class LumantirSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private plugin: LumantirPlugin,
  ) {
    super(app, plugin);
  }

  /** Obsidian 1.13+: the same rows, declared so they show up in the settings search. */
  getSettingDefinitions(): SettingDefinitionItem[] {
    return [
      {
        name: "Lumantir",
        searchable: false,
        render: (setting) => {
          this.containerEl.addClass("lumantir-settings");
          setting.settingEl.empty();
          setting.settingEl.addClass("lumantir-settings", "lumantir-header");
          this.renderBrand(setting.settingEl);
        },
      },
      { name: "API key", desc: apiKeyDesc(), aliases: ["key", "lum_"], render: (setting) => this.apiKeySetting(setting) },
      { name: "Daily notes folder", desc: FOLDER_DESC, render: (setting) => this.folderSetting(setting) },
      { name: "Heading", desc: HEADING_DESC, render: (setting) => this.headingSetting(setting) },
      { name: "Add on startup", desc: AUTO_DESC, render: (setting) => this.autoInsertSetting(setting) },
      {
        name: "Requests",
        searchable: false,
        render: (setting) => {
          setting.settingEl.empty();
          setting.settingEl.addClass("lumantir-settings", "lumantir-footer");
          this.renderNote(setting.settingEl);
        },
      },
    ];
  }

  /** Obsidian before 1.13 (and the fallback when the declarative settings are not used). */
  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("lumantir-settings");
    this.renderBrand(containerEl);
    this.apiKeySetting(new Setting(containerEl));
    this.folderSetting(new Setting(containerEl));
    this.headingSetting(new Setting(containerEl));
    this.autoInsertSetting(new Setting(containerEl));
    this.renderNote(containerEl);
  }

  private renderBrand(el: HTMLElement): void {
    const brand = el.createDiv({ cls: "lumantir-brand" });
    brand.createEl("img", { attr: { src: LOGO_URL, alt: "" } });
    brand.createSpan({ cls: "lumantir-word", text: "L U M A N T I R" });
    const live = brand.createSpan({ cls: "lumantir-live" });
    live.createEl("i");
    live.appendText("live");
    el.createEl("p", { cls: "lumantir-tagline", text: "Today's world briefing in your daily note." });
  }

  private renderNote(el: HTMLElement): void {
    el.createEl("p", {
      cls: "lumantir-note",
      text: "Each briefing uses 4 of your plan's daily requests. Calls go only to lumantir.com over HTTPS with your key.",
    });
  }

  private apiKeySetting(setting: Setting): void {
    setting
      .setName("API key")
      .setDesc(apiKeyDesc())
      .addText((text) => {
        text.inputEl.type = "password";
        text
          .setPlaceholder("lum_...")
          .setValue(this.plugin.settings.apiKey)
          .onChange(async (value) => {
            this.plugin.settings.apiKey = value.trim();
            await this.plugin.saveSettings();
          });
      });
  }

  private folderSetting(setting: Setting): void {
    setting
      .setName("Daily notes folder")
      .setDesc(FOLDER_DESC)
      .addText((text) =>
        text
          .setPlaceholder("Journal")
          .setValue(this.plugin.settings.folder)
          .onChange(async (value) => {
            this.plugin.settings.folder = value.trim();
            await this.plugin.saveSettings();
          }),
      );
  }

  private headingSetting(setting: Setting): void {
    setting
      .setName("Heading")
      .setDesc(HEADING_DESC)
      .addText((text) =>
        text
          .setPlaceholder(DEFAULT_HEADING)
          .setValue(this.plugin.settings.heading)
          .onChange(async (value) => {
            this.plugin.settings.heading = value.trim() || DEFAULT_HEADING;
            await this.plugin.saveSettings();
          }),
      );
  }

  private autoInsertSetting(setting: Setting): void {
    setting
      .setName("Add on startup")
      .setDesc(AUTO_DESC)
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.autoInsert).onChange(async (value) => {
          this.plugin.settings.autoInsert = value;
          await this.plugin.saveSettings();
        }),
      );
  }
}

const FOLDER_DESC = "Used only when the core Daily notes plugin is off. Notes are named YYYY-MM-DD.md.";
const HEADING_DESC = "The briefing goes under this heading in the daily note.";
const AUTO_DESC = "Once a day, when Obsidian opens, add the briefing to today's daily note.";

function apiKeyDesc(): DocumentFragment {
  return createFragment((f) => {
    f.appendText("Your lum_... key. ");
    f.createEl("a", { text: "Get your key", href: KEY_URL });
  });
}
