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
  getAttachmentExtensions(): string[];

  // Date
  getDateSnippetsAfterCompletion(): 'noop' | 'createNote' | 'navigateToNote';

  // Links
  getLinksSyncEnable(): boolean;
  getLinksHoverEnable(): boolean;

  // Graph
  getGraphOnStartup(): boolean;
  getGraphNavigateToPreview(): boolean;
  getGraphStyle(): object;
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
  getAttachmentExtensions() {
    return 'pdf mp3 webm wav m4a mp4 avi mov rtf txt doc docx pages xls xlsx numbers ppt pptm pptx'
      .split(' ').map(e => '.' + e);
  }
  getDateSnippetsAfterCompletion(): 'noop' | 'createNote' | 'navigateToNote' { return 'createNote'; }
  getLinksSyncEnable() { return true; }
  getLinksHoverEnable() { return true; }
  getGraphOnStartup() { return false; }
  getGraphNavigateToPreview() { return false; }
  getGraphStyle() { return {}; }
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
  static getAttachmentExtensions(): string[] { return Config.defaultConfig.getAttachmentExtensions(); }
  static getDateSnippetsAfterCompletion(): 'noop' | 'createNote' | 'navigateToNote' { return Config.defaultConfig.getDateSnippetsAfterCompletion(); }
  static getLinksSyncEnable(): boolean { return Config.defaultConfig.getLinksSyncEnable(); }
  static getLinksHoverEnable(): boolean { return Config.defaultConfig.getLinksHoverEnable(); }
  static getGraphOnStartup(): boolean { return Config.defaultConfig.getGraphOnStartup(); }
  static getGraphNavigateToPreview(): boolean { return Config.defaultConfig.getGraphNavigateToPreview(); }
  static getGraphStyle(): object { return Config.defaultConfig.getGraphStyle(); }
}
