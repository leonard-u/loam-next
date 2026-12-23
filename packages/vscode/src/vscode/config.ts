import { Disposable, workspace } from 'vscode';
import { ALWAYS_EXCLUDED, filesExcludeGlobs, IFoamConfig } from '@lovs/core';
import { expandAlternateGroups } from './utils/glob-expand';

export class VsCodeFoamConfig implements IFoamConfig {
  getFilesInclude(): string[] {
    return workspace
      .getConfiguration()
      .get('lovs.files.include', ['**/*'])
      .flatMap(expandAlternateGroups);
  }

  getFilesExclude(): string[] {
    return [
      ...ALWAYS_EXCLUDED,
      ...workspace.getConfiguration().get('lovs.files.exclude', []),
      ...filesExcludeGlobs(
        workspace.getConfiguration().get('files.exclude', {})
      ),
    ].flatMap(expandAlternateGroups);
  }

  getAttachmentExtensions(): string[] {
    return workspace
      .getConfiguration('lovs')
      .get(
        'files.attachmentExtensions',
        'pdf mp3 webm wav m4a mp4 avi mov rtf txt doc docx pages xls xlsx numbers ppt pptm pptx'
      )
      .split(' ')
      .map((e: string) => '.' + e.trim());
  }

  getDateSnippetsAfterCompletion(): 'noop' | 'createNote' | 'navigateToNote' {
    return workspace
      .getConfiguration('lovs')
      .get('dateSnippets.afterCompletion', 'createNote') as
      | 'noop'
      | 'createNote'
      | 'navigateToNote';
  }

  getLinksSyncEnable(): boolean {
    return workspace.getConfiguration('lovs').get('links.sync.enable', true);
  }

  getLinksHoverEnable(): boolean {
    return workspace.getConfiguration('lovs').get('links.hover.enable', true);
  }

  getGraphOnStartup(): boolean {
    return workspace.getConfiguration('lovs').get('graph.onStartup', false);
  }

  getGraphNavigateToPreview(): boolean {
    return workspace
      .getConfiguration('lovs')
      .get('graph.navigateToPreview', false);
  }

  getGraphStyle(): object {
    return workspace.getConfiguration('lovs').get('graph.style', {});
  }
}

export interface ConfigurationMonitor<T> extends Disposable {
  (): T;
}

export const getFoamVsCodeConfig = <T>(key: string, defaultValue?: T): T =>
  workspace.getConfiguration('lovs').get(key, defaultValue);

export const monitorFoamVsCodeConfig = <T>(
  key: string
): ConfigurationMonitor<T> => {
  let value: T = getFoamVsCodeConfig(key);
  const listener = workspace.onDidChangeConfiguration(e => {
    if (e.affectsConfiguration('lovs.' + key)) {
      value = getFoamVsCodeConfig(key);
    }
  });
  const ret = () => {
    return value;
  };
  ret.dispose = () => listener.dispose();
  return ret;
};
