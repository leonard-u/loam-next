import { Disposable, workspace } from 'vscode';
import { ALWAYS_EXCLUDED, filesExcludeGlobs, IFoamConfig } from '@foam/core';
import { expandAlternateGroups } from './utils/glob-expand';

export class VsCodeFoamConfig implements IFoamConfig {
  getFilesInclude(): string[] {
    return workspace
      .getConfiguration()
      .get('foam.files.include', ['**/*'])
      .flatMap(expandAlternateGroups);
  }

  getFilesExclude(): string[] {
    return [
      ...ALWAYS_EXCLUDED,
      ...workspace.getConfiguration().get('foam.files.exclude', []),
      ...filesExcludeGlobs(
        workspace.getConfiguration().get('files.exclude', {})
      ),
    ].flatMap(expandAlternateGroups);
  }

  getAttachmentExtensions(): string[] {
    return workspace
      .getConfiguration('foam')
      .get(
        'files.attachmentExtensions',
        'pdf mp3 webm wav m4a mp4 avi mov rtf txt doc docx pages xls xlsx numbers ppt pptm pptx'
      )
      .split(' ')
      .map((e: string) => '.' + e.trim());
  }

  getDateSnippetsAfterCompletion(): 'noop' | 'createNote' | 'navigateToNote' {
    return workspace
      .getConfiguration('foam')
      .get('dateSnippets.afterCompletion', 'createNote') as
      | 'noop'
      | 'createNote'
      | 'navigateToNote';
  }

  getLinksSyncEnable(): boolean {
    return workspace.getConfiguration('foam').get('links.sync.enable', true);
  }

  getLinksHoverEnable(): boolean {
    return workspace.getConfiguration('foam').get('links.hover.enable', true);
  }

  getGraphOnStartup(): boolean {
    return workspace.getConfiguration('foam').get('graph.onStartup', false);
  }

  getGraphNavigateToPreview(): boolean {
    return workspace
      .getConfiguration('foam')
      .get('graph.navigateToPreview', false);
  }

  getGraphStyle(): object {
    return workspace.getConfiguration('foam').get('graph.style', {});
  }
}

export interface ConfigurationMonitor<T> extends Disposable {
  (): T;
}

export const getFoamVsCodeConfig = <T>(key: string, defaultValue?: T): T =>
  workspace.getConfiguration('foam').get(key, defaultValue);

export const updateFoamVsCodeConfig = <T>(key: string, value: T) =>
  workspace.getConfiguration().update('foam.' + key, value);

export const monitorFoamVsCodeConfig = <T>(
  key: string
): ConfigurationMonitor<T> => {
  let value: T = getFoamVsCodeConfig(key);
  const listener = workspace.onDidChangeConfiguration(e => {
    if (e.affectsConfiguration('foam.' + key)) {
      value = getFoamVsCodeConfig(key);
    }
  });
  const ret = () => {
    return value;
  };
  ret.dispose = () => listener.dispose();
  return ret;
};
