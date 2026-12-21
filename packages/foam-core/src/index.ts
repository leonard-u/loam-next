// Core models
export { URI, asAbsoluteUri } from './model/uri';
export type { URIComponents } from './model/uri';
export { Range } from './model/range';
export { Position } from './model/position';
export { Location } from './model/location';
export { Resource, ResourceLink, NoteLinkDefinition, Block, Footnote } from './model/note';
export type { ResourceParser, ResourceJson, Tag, Section } from './model/note';
export { Task, TaskStatus } from './model/task';
export { FoamWorkspace } from './model/workspace';
export { FoamGraph } from './model/graph';
export type { Connection } from './model/graph';
export { FoamTags } from './model/tags';
export type { ResourceProvider } from './model/provider';
export type { BootstrapOptions, Foam, Services } from './model/foam';
export { bootstrap } from './model/foam';

// Services
export type { IDataStore, IWatcher, IMatcher } from './services/datastore';
export {
  GenericDataStore,
  FileListBasedMatcher,
  AlwaysIncludeMatcher,
  SubstringExcludeMatcher,
} from './services/datastore';
export { GlobMatcher, PlaceholderMatcher } from './services/glob-matcher';
export type { GlobMatcherRoot } from './services/glob-matcher';
export { createMarkdownParser, getLinkDefinitions, getBlockFor } from './services/markdown-parser';
export type {
  ParserPlugin,
  ParserCache,
  ParserCacheEntry,
  ParseObserver,
} from './services/markdown-parser';
export { LoadProfiler } from './services/load-profiler';
export type { LoadProfileStats, ParseSample } from './services/load-profiler';
export { EventLoopMonitor, formatMemoryUsage } from './services/host-metrics';
export { MarkdownResourceProvider, createMarkdownReferences } from './services/markdown-provider';
export {
  AttachmentResourceProvider,
  imageExtensions,
  defaultAttachmentExtensions,
} from './services/attachment-provider';
export { TextEdit, WorkspaceTextEdit } from './services/text-edit';
export type { WorkspaceTextEditGroup } from './services/text-edit';
export { MarkdownLink } from './services/markdown-link';
export { completionAt } from './services/completion';
export type { CompletionContext } from './services/completion';
export { HeadingEdit } from './services/heading-edit';
export type { HeadingEditResult } from './services/heading-edit';
export { TagEdit } from './services/tag-edit';
export type { TagEditResult } from './services/tag-edit';
export {
  computeWikilinkRenameEdits,
  computeDirectoryWikilinkRenameEdits,
  listDirectoryRenamePairs,
} from './services/link-integrity';

// Rendering
export type { RenderContext } from './services/render-context';
export { createRenderContext } from './services/render-context';

// Config
export type { IFoamConfig } from './config';
export {
  Config,
  DefaultFoamConfig,
  ALWAYS_EXCLUDED,
  filesExcludeGlobs,
} from './config';

// Utilities
export { Logger, BaseLogger, ConsoleLogger, NoOpLogger } from './utils/log';
export type { ILogger, LogLevel, LogLevelThreshold } from './utils/log';
export { toSlug } from './utils/slug';
export { convertDateformatToDayjs } from './utils/date-format';
export { calendarDate, parseIsoDate, formatIsoDate } from './utils/date';
export {
  isSubsequence,
  foldForMatching,
  withFoldedForm,
  escapeHtml,
} from './utils/string';
export { extractHashtags, extractTagsFromProp, HASHTAG_REGEX } from './utils/hashtags';
export {
  getExcerpt,
  getFrontMatterRange,
  stripFrontMatter,
  stripFrontMatterAndTitle,
  stripImages,
  isInFrontMatter,
  isOnYAMLKeywordLine,
} from './utils/md';
export type { ICache } from './utils/cache';
export { isNotNull, isSome, isNone, isNumeric, hash, firstFrom, lazyExecutor } from './utils/core';
export { getHeadingFromFileName } from './utils/index';
export {
  joinPath,
  changeExtension,
  isWithinPath,
  isPathWithin,
  asAbsolutePaths,
  relativeTo,
  fromFsPath,
} from './utils/path';
export {
  isWindows,
  isMacintosh,
  isLinux,
  isReactNative,
  detectPlatform,
} from './common/platform';
export type { PlatformEnv, PlatformInfo } from './common/platform';
export { TaskDeduplicator } from './utils/task-deduplicator';
export type { Progress, ProgressCallback } from './services/progress';
export { CancellationError } from './services/progress';

// Graph builder
export { buildGraphData } from './services/graph-data-builder';
export type {
  GraphNodeData,
  BuiltGraphData,
  GraphBuilderOptions,
} from './services/graph-data-builder';

// Lint
export type { LintIssue, LintRelatedInfo } from './lint/lint';

// Common
export type { IDisposable } from './common/lifecycle';
export { Emitter } from './common/event';
export type { Event } from './common/event';
export { CancellationTokenSource } from './common/cancellation';
export type { CancellationToken } from './common/cancellation';
export { Variable } from './common/snippetParser';
export { FoamError } from './common/errors';
export type { FoamErrorCode } from './common/errors';

// Commands (high-level workspace operations)
export { listTags } from './commands/list';
export type { TagItem } from './commands/list';

// Logseq
export * from './logseq';
export type { PageNaming } from './model/workspace';
