/*global markdownit:readonly*/

import {
  workspace,
  ExtensionContext,
  window,
  RelativePattern,
  FileType,
  Uri,
  extensions,
  commands,
  WorkspaceFolder,
} from 'vscode';
import {
  MarkdownResourceProvider,
  Logger,
  Config,
  LoadProfiler,
  EventLoopMonitor,
  formatMemoryUsage,
  createLogseqParserPlugin,
  LogseqGraph,
  PAGE_EXTENSION,
} from '@lovs/core';
import { toVsCodeUri } from './vscode/utils/vsc-utils';

import { features } from './vscode/features';
import { FoamFeatureResult } from './types';
import { VsCodeOutputLogger, exposeLogger } from './vscode/services/logging';
import { VsCodeFoamConfig } from './vscode/config';
import { AttachmentResourceProvider } from '@lovs/core';
import { VsCodeWatcher } from './vscode/services/watcher';
import { bootstrap, createMarkdownParser } from '@lovs/core';
import VsCodeBasedParserCache from './vscode/services/cache';
import { createMatcherAndDataStore } from './vscode/services/editor';
import { buildWorkspaceWatchGlob } from './vscode/utils/watch-glob';
import { detectLogseqGraph, excludesOf } from './logseq/active-graph';
import { UnreadableGraphConfig } from './logseq/graph-folder';
import { otherExtensionNotice } from './logseq/other-extensions';

export async function activate(context: ExtensionContext) {
  const logger = new VsCodeOutputLogger();
  Logger.setDefaultLogger(logger);
  exposeLogger(context, logger);

  Config.setDefaultConfig(new VsCodeFoamConfig());
  try {
    Logger.info('Starting Foam');

    if (workspace.workspaceFolders === undefined) {
      Logger.info('No workspace open. Foam will not start');
      return;
    }

    let graph: LogseqGraph | undefined;
    try {
      graph = await detectLogseqGraph();
    } catch (e) {
      if (!(e instanceof UnreadableGraphConfig)) {
        throw e;
      }
      const folder = e.folder as WorkspaceFolder;
      window.showErrorMessage(
        `Lovs cannot read ${folder.name}/logseq/config.edn: ${e.message}`
      );
      return;
    }
    if (!graph) {
      Logger.info('No Logseq graph in this workspace; Lovs stays inactive.');
      return;
    }
    // Only the graph folder is loaded; other workspace folders are ignored
    const graphFolder = workspace.getWorkspaceFolder(toVsCodeUri(graph.root));

    const includes = Config.getFilesInclude();
    const excludes = [...Config.getFilesExclude(), ...excludesOf(graph)];
    const {
      matcher,
      dataStore: rawDataStore,
      includePatterns,
      excludePatterns,
    } = await createMatcherAndDataStore([graphFolder], includes, excludes);

    Logger.info('Loading from ' + graphFolder.uri.fsPath);
    Logger.info(
      '  Include: ' + includePatterns.get(graphFolder.name).join(',')
    );
    Logger.info(
      '  Exclude: ' + excludePatterns.get(graphFolder.name).join(',')
    );

    const notesExtensions = [PAGE_EXTENSION];
    const attachmentProvider = new AttachmentResourceProvider(
      Config.getAttachmentExtensions()
    );

    const watchGlob = buildWorkspaceWatchGlob(
      notesExtensions,
      attachmentProvider
    );
    const watcher = new VsCodeWatcher(
      [
        workspace.createFileSystemWatcher(
          new RelativePattern(graphFolder.uri, watchGlob)
        ),
      ],
      workspace.onDidSaveTextDocument,
      {
        watchers: [
          workspace.createFileSystemWatcher(
            new RelativePattern(graphFolder.uri, '**/*'),
            false,
            true,
            false
          ),
        ],
        listFilesInFolder: async (uri: Uri) => {
          try {
            const stat = await workspace.fs.stat(uri);
            return stat.type & FileType.Directory
              ? await workspace.findFiles(new RelativePattern(uri, watchGlob))
              : [];
          } catch {
            // Already gone again
            return [];
          }
        },
      }
    );
    context.subscriptions.push(watcher);
    // Attributes the workspace load time to reading vs parsing vs neither, so
    // that a slow startup reported by a user can be diagnosed from the log
    // alone. See issue #1689.
    const profiler = new LoadProfiler();
    const eventLoopMonitor = new EventLoopMonitor();

    const dataStore = profiler.instrumentDataStore(rawDataStore);

    const parserCache = await VsCodeBasedParserCache.create(context);
    context.subscriptions.push(parserCache);
    // A change to `markdown.math.enabled` applies from the next activation
    const parser = createMarkdownParser(
      [createLogseqParserPlugin(graph)],
      parserCache,
      profiler.onParse,
      {
        variant: `logseq:1:${JSON.stringify(graph.config)}`,
        math: workspace
          .getConfiguration('markdown')
          .get<boolean>('math.enabled', true),
      }
    );

    // `[[A/B]]` is a page name and never a folder
    const markdownProvider = new MarkdownResourceProvider(
      dataStore,
      parser,
      notesExtensions,
      'disabled'
    );

    context.subscriptions.push(markdownProvider, attachmentProvider);

    profiler.start();
    eventLoopMonitor.start();

    const foamPromise = bootstrap({
      roots: [graph.root],
      matcher,
      watcher,
      dataStore,
      parser,
      providers: [markdownProvider, attachmentProvider],
      naming: graph,
      defaultExtension: PAGE_EXTENSION,
    });

    // Load the features
    const featuresPromises = features.map(feature =>
      feature(context, foamPromise)
    );

    const foam = await foamPromise;
    // Register for disposal right away: a feature failing to load further
    // down must not leave the workspace/graph/watchers alive and untracked
    context.subscriptions.push(foam);
    profiler.stop();
    eventLoopMonitor.stop();

    const resources = foam.workspace.list();
    const noteCount = resources.filter(r => r.type === 'note').length;
    const attachmentCount = resources.filter(
      r => r.type === 'image' || r.type === 'attachment'
    ).length;
    Logger.info(`Loaded ${resources.length} resources`);
    Logger.info(
      profiler.formatReport({
        resources: `${resources.length} (${noteCount} notes, ${attachmentCount} attachments) from ${graphFolder.name}`,
        'event loop': eventLoopMonitor.format(),
        memory: formatMemoryUsage(),
      })
    );

    // One broken feature must degrade that feature only, not abort the whole
    // activation (which would also skip extendMarkdownIt for every feature)
    const settled = await Promise.allSettled(featuresPromises);
    settled.forEach((result, i) => {
      if (result.status === 'rejected') {
        Logger.error(
          `Feature #${i} (${
            features[i].name || 'anonymous'
          }) failed to activate`,
          result.reason
        );
      }
    });
    const feats = settled
      .filter(
        (r): r is PromiseFulfilledResult<FoamFeatureResult | void> =>
          r.status === 'fulfilled'
      )
      .map(r => r.value)
      .filter((r): r is FoamFeatureResult => r != null);

    context.subscriptions.push(
      workspace.onDidChangeConfiguration(e => {
        if (
          [
            'lovs.files.exclude',
            'lovs.files.include',
            'lovs.files.attachmentExtensions',
          ].some(setting => e.affectsConfiguration(setting))
        ) {
          window.showInformationMessage(
            'Lovs: Reload the window to use the updated settings'
          );
        }
      })
    );

    showOtherExtensionNotice(context);

    return {
      extendMarkdownIt: (md: markdownit) => {
        return feats.reduce((acc: markdownit, r) => {
          return r.extendMarkdownIt ? r.extendMarkdownIt(acc) : acc;
        }, md);
      },
      foam,
    };
  } catch (e) {
    Logger.error('An error occurred while starting Lovs', e);
    window.showErrorMessage(
      `An error occurred while starting Lovs. ${e.stack}`
    );
  }
}

const NOTICE_DISMISSED_KEY = 'lovs.otherExtensionNotice.dismissed';

/** Points out Foam or Loam enabled next to Lovs, unless dismissed here */
function showOtherExtensionNotice(context: ExtensionContext) {
  const notice = otherExtensionNotice(
    id => extensions.getExtension(id) !== undefined,
    context.workspaceState.get(NOTICE_DISMISSED_KEY, false)
  );
  if (!notice) {
    return;
  }
  const show = 'Show in Extensions';
  const dismiss = "Don't show again";
  window.showWarningMessage(notice.message, show, dismiss).then(choice => {
    if (choice === show) {
      commands.executeCommand(
        'workbench.extensions.search',
        notice.ids.map(id => `@id:${id}`).join(' ')
      );
    } else if (choice === dismiss) {
      context.workspaceState.update(NOTICE_DISMISSED_KEY, true);
    }
  });
}
