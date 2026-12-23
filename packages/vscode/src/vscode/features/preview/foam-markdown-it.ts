/*global markdownit:readonly*/

import MarkdownIt from 'markdown-it';
import markdownItFootnote from 'markdown-it-footnote';
import {
  FoamWorkspace,
  Resource,
  ResourceParser,
  RenderContext,
  createRenderContext,
} from '@lovs/core';
import { default as markdownItFoamTags } from './tag-highlight';
import { default as markdownItWikilinkNavigation } from './wikilink-navigation';
import { default as markdownItRemoveLinkReferences } from './remove-wikilink-references';
import { default as markdownItWikilinkEmbed } from './wikilink-embed';
import { default as escapeWikilinkPipes } from './escape-wikilink-pipes';
import { default as markdownItBlockAnchorIds } from './block-anchor-ids';
import { LinkResolver } from './wikilink-navigation';

/**
 * Options for assembling the Foam markdown-it pipeline. All host-specific
 * concerns are injected as functions so the factory itself stays decoupled
 * from VS Code and works in any environment that has a workspace and graph.
 */
export interface FoamMarkdownItOptions {
  workspace: FoamWorkspace;
  parser: ResourceParser;
  linkResolver: LinkResolver;
  /** Resolves the active resource for self-fragment embeds. */
  getCurrentResource: () => Resource | null;
  /** Whether the host is a virtual workspace (no local FS). Defaults to false. */
  isVirtualWorkspace?: () => boolean;
  /** Whether to render `[^id]` footnotes. Defaults to true. */
  footnotes?: boolean;
  /** Forwarded to `markdownItWikilinkNavigation`. Defaults to `resolve`. */
  directoryMode?: 'resolve' | 'disabled';
  /** Default embed note type, e.g. `full-card`. */
  getEmbedNoteType?: () => string;
  /** Initial markdown-it options for fresh inner instances. */
  innerMdOptions?: { html?: boolean };
  /** Shared render context — pass one in to span multiple invocations,
   * otherwise a fresh one is created. */
  renderContext?: RenderContext;
  /**
   * Returns the instance that renders note embeds. It is called during a
   * render, so it must be safe to re-enter. Defaults to a fresh instance
   * built by this factory from the same options.
   */
  createInnerMd?: () => markdownit;
}

/**
 * Builds a markdown-it instance carrying the full Foam pipeline:
 * pipe-escape → footnotes → embed → tags → navigation → reference cleanup
 * → block anchors.
 *
 * The caller can either pass in an existing `md` to extend or omit it to get
 * a fresh one. Inner renders (for embeds) go through `createInnerMd`, by
 * default fresh instances built from the same options.
 */
export function createFoamMarkdownIt(
  options: FoamMarkdownItOptions,
  target?: markdownit
): markdownit {
  const {
    workspace,
    parser,
    linkResolver,
    directoryMode,
    getCurrentResource,
    isVirtualWorkspace,
    getEmbedNoteType,
    footnotes = true,
    innerMdOptions = { html: true },
    renderContext = createRenderContext(),
  } = options;

  const md = target ?? MarkdownIt(innerMdOptions);

  // Inherit html setting from the passed-in instance when extending, so inner
  // renders match the host's lockdown.
  const outerHtmlOption =
    (md as { options?: { html?: boolean } }).options?.html ??
    innerMdOptions.html ??
    true;

  const createInnerMd =
    options.createInnerMd ??
    ((): markdownit =>
      createFoamMarkdownIt(
        { ...options, renderContext },
        MarkdownIt({ html: outerHtmlOption })
      ));

  let r = escapeWikilinkPipes(md);
  if (footnotes) {
    r = r.use(markdownItFootnote);
  }
  r = markdownItWikilinkEmbed(r, workspace, parser, {
    getCurrentResource,
    createInnerMd,
    renderContext,
    isVirtualWorkspace,
    getEmbedNoteType,
  });
  r = markdownItFoamTags(r, workspace);
  r = markdownItWikilinkNavigation(r, workspace, {
    linkResolver,
    directoryMode,
  });
  r = markdownItRemoveLinkReferences(r, workspace);
  r = markdownItBlockAnchorIds(r);
  return r;
}
