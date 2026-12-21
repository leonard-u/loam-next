/**
 * Functionality that executes user-supplied JavaScript, which depends on
 * Node's `vm` module for sandboxed execution: JS templates, daily-note
 * resolution through them, and JS query rendering.
 *
 * Kept out of the main `@foam/core` barrel so that non-Node consumers
 * (browsers, React Native) can bundle the default entry point without
 * shims. Import from `@foam/core/scripting` only in Node-based hosts
 * (the VS Code extension host).
 */

export { TemplateLoader } from '../templates/template-loader';
export { resolveDailyNote } from '../templates/daily-note-resolver';
export type { ResolveDailyNoteOptions } from '../templates/daily-note-resolver';
export { renderJsQuery } from '../query/js';
export type { RenderJsQueryOptions } from '../query/js';
