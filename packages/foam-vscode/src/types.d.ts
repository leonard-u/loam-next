import { ExtensionContext } from 'vscode';
import markdownit from 'markdown-it';
import { Foam } from '@foam/core';

/**
 * Optional contributions a feature can return at activation time. The
 * extension entrypoint aggregates these across all features:
 * - `extendMarkdownIt` is composed left-to-right and exposed on the public
 *   `extendMarkdownIt` extension export.
 */
export interface FoamFeatureResult {
  extendMarkdownIt?: (md: markdownit) => markdownit;
}

export type FoamFeature = (
  context: ExtensionContext,
  foamPromise: Promise<Foam>
) => Promise<FoamFeatureResult | void> | FoamFeatureResult | void;
