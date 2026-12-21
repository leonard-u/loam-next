/**
 * The `foam.openDailyNote.*` settings that used to place and title daily
 * notes; a setting the user did not set is `undefined`. Foam no longer
 * follows them: it reads them only to say they are ignored and to offer a
 * daily-note template that does what they did.
 */
export interface LegacyDailyNoteSettings {
  directory?: string;
  filenameFormat?: string;
  fileExtension?: string;
  titleFormat?: string;
}

export interface IFoamConfig {
  // Files
  getFilesInclude(): string[];
  getFilesExclude(): string[];
  getDefaultNoteExtension(): string;
  getNotesExtensions(): string[];
  getAttachmentExtensions(): string[];
  getNewNotePath(): 'root' | 'currentDir';

  // Templates
  getTemplatesFolder(): string;

  // Daily notes
  getLegacyDailyNoteSettings(): LegacyDailyNoteSettings;
  getOpenDailyNoteOnStartup(): boolean;

  // Date
  getDateLocale(): string;
  getDateSnippetsAfterCompletion(): 'noop' | 'createNote' | 'navigateToNote';

  // Links
  getLinksDirectoryMode(): 'resolve' | 'disabled';
  getLinksSyncEnable(): boolean;
  getLinksHoverEnable(): boolean;
  getEditLinkReferenceDefinitions(): 'withExtensions' | 'withoutExtensions' | 'off';

  // Completion
  getCompletionLabel(): 'path' | 'title' | 'identifier';
  getCompletionUseAlias(): 'never' | 'whenPathDiffersFromTitle';
  getCompletionLinkFormat(): 'wikilink' | 'link';

  // Preview
  getPreviewEmbedNoteType(): 'full-inline' | 'full-card' | 'content-inline' | 'content-card';

  // Graph
  getGraphOnStartup(): boolean;
  getGraphNavigateToPreview(): boolean;
  getGraphStyle(): object;

  // Languages
  getSupportedLanguages(): string[];
}

/**
 * Paths that are never knowledge base content, excluded regardless of
 * configuration.
 *
 * `foam.files.exclude` is an array setting, so a user value replaces the
 * default instead of extending it — anything left to that default disappears
 * the moment someone adds a single pattern of their own.
 */
export const ALWAYS_EXCLUDED = [
  '**/.foam/**',
  '**/.git/**',
  '**/.hg/**',
  '**/.svn/**',
  '**/.DS_Store',
  '**/Thumbs.db',
];

/**
 * The exclude globs in the value of VS Code's `files.exclude` setting.
 *
 * Only keys set to `true` are used. `false` switches a pattern off. A
 * `{ "when": ... }` value hides a file only next to a matching sibling, which
 * a glob can't check, so those files stay in.
 *
 * Keys starting with `!` are exceptions (VS Code 1.145+) that re-include part
 * of an excluded folder. Foam doesn't apply them, so what they re-include stays
 * excluded; passed on as a glob, a lone `!x` would match every path but `x`.
 */
export function filesExcludeGlobs(filesExclude: Record<string, unknown>) {
  return Object.keys(filesExclude).filter(
    glob => filesExclude[glob] === true && !glob.trimStart().startsWith('!')
  );
}

export class DefaultFoamConfig implements IFoamConfig {
  getFilesInclude() { return ['**/*']; }
  getFilesExclude() { return []; }
  getDefaultNoteExtension() { return '.md'; }
  getNotesExtensions() { return ['.md']; }
  getAttachmentExtensions() {
    return 'pdf mp3 webm wav m4a mp4 avi mov rtf txt doc docx pages xls xlsx numbers ppt pptm pptx'
      .split(' ').map(e => '.' + e);
  }
  getNewNotePath(): 'root' | 'currentDir' { return 'root'; }
  getTemplatesFolder() { return '.foam/templates'; }
  getLegacyDailyNoteSettings(): LegacyDailyNoteSettings { return {}; }
  getOpenDailyNoteOnStartup() { return false; }
  getDateLocale() { return 'default'; }
  getDateSnippetsAfterCompletion(): 'noop' | 'createNote' | 'navigateToNote' { return 'createNote'; }
  getLinksDirectoryMode(): 'resolve' | 'disabled' { return 'resolve'; }
  getLinksSyncEnable() { return true; }
  getLinksHoverEnable() { return true; }
  getEditLinkReferenceDefinitions(): 'withExtensions' | 'withoutExtensions' | 'off' { return 'off'; }
  getCompletionLabel(): 'path' | 'title' | 'identifier' { return 'path'; }
  getCompletionUseAlias(): 'never' | 'whenPathDiffersFromTitle' { return 'never'; }
  getCompletionLinkFormat(): 'wikilink' | 'link' { return 'wikilink'; }
  getPreviewEmbedNoteType(): 'full-inline' | 'full-card' | 'content-inline' | 'content-card' { return 'full-card'; }
  getGraphOnStartup() { return false; }
  getGraphNavigateToPreview() { return false; }
  getGraphStyle() { return {}; }
  getSupportedLanguages() { return ['markdown']; }
}

/**
 * Static accessor for the active {@link IFoamConfig}.
 *
 * The config is global state seeded with {@link DefaultFoamConfig} at module
 * load. Hosts (CLI's `loadWorkspaceFromDirectory`, the VS Code extension's
 * `activate`) call {@link setDefaultConfig} to install workspace-aware
 * settings before any command runs.
 *
 * If a caller forgets to initialize, `Config` returns the defaults silently
 * — that's the deliberate fallback so that small isolated calls (tests,
 * library consumers) work without ceremony. The cost is that user-configured
 * settings won't take effect; hosts must call `setDefaultConfig` exactly
 * once at bootstrap.
 */
export class Config {
  private static defaultConfig: IFoamConfig = new DefaultFoamConfig();

  static setDefaultConfig(config: IFoamConfig): void {
    Config.defaultConfig = config;
  }

  static getFilesInclude(): string[] { return Config.defaultConfig.getFilesInclude(); }
  static getFilesExclude(): string[] { return Config.defaultConfig.getFilesExclude(); }
  static getDefaultNoteExtension(): string { return Config.defaultConfig.getDefaultNoteExtension(); }
  static getNotesExtensions(): string[] { return Config.defaultConfig.getNotesExtensions(); }
  static getAttachmentExtensions(): string[] { return Config.defaultConfig.getAttachmentExtensions(); }
  static getNewNotePath(): 'root' | 'currentDir' { return Config.defaultConfig.getNewNotePath(); }
  static getTemplatesFolder(): string { return Config.defaultConfig.getTemplatesFolder(); }
  static getLegacyDailyNoteSettings(): LegacyDailyNoteSettings { return Config.defaultConfig.getLegacyDailyNoteSettings(); }
  static getOpenDailyNoteOnStartup(): boolean { return Config.defaultConfig.getOpenDailyNoteOnStartup(); }
  static getDateLocale(): string { return Config.defaultConfig.getDateLocale(); }
  static getDateSnippetsAfterCompletion(): 'noop' | 'createNote' | 'navigateToNote' { return Config.defaultConfig.getDateSnippetsAfterCompletion(); }
  static getLinksDirectoryMode(): 'resolve' | 'disabled' { return Config.defaultConfig.getLinksDirectoryMode(); }
  static getLinksSyncEnable(): boolean { return Config.defaultConfig.getLinksSyncEnable(); }
  static getLinksHoverEnable(): boolean { return Config.defaultConfig.getLinksHoverEnable(); }
  static getEditLinkReferenceDefinitions(): 'withExtensions' | 'withoutExtensions' | 'off' { return Config.defaultConfig.getEditLinkReferenceDefinitions(); }
  static getCompletionLabel(): 'path' | 'title' | 'identifier' { return Config.defaultConfig.getCompletionLabel(); }
  static getCompletionUseAlias(): 'never' | 'whenPathDiffersFromTitle' { return Config.defaultConfig.getCompletionUseAlias(); }
  static getCompletionLinkFormat(): 'wikilink' | 'link' { return Config.defaultConfig.getCompletionLinkFormat(); }
  static getPreviewEmbedNoteType(): 'full-inline' | 'full-card' | 'content-inline' | 'content-card' { return Config.defaultConfig.getPreviewEmbedNoteType(); }
  static getGraphOnStartup(): boolean { return Config.defaultConfig.getGraphOnStartup(); }
  static getGraphNavigateToPreview(): boolean { return Config.defaultConfig.getGraphNavigateToPreview(); }
  static getGraphStyle(): object { return Config.defaultConfig.getGraphStyle(); }
  static getSupportedLanguages(): string[] { return Config.defaultConfig.getSupportedLanguages(); }
}
