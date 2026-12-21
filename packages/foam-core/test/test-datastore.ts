import picomatch from 'picomatch';
import { Logger } from '../src/utils/log';
import { IMatcher } from '../src/services/datastore';
import { URI } from '../src/model/uri';
import { isWindows } from '../src/common/platform';
import { asAbsolutePaths } from '../src/utils/path';

export const toMatcherPathFormat = isWindows
  ? (uri: URI) => uri.toFsPath().replace(/\\/g, '/')
  : (uri: URI) => uri.toFsPath();

const toFsPath = isWindows
  ? (path: string): string => path.replace(/\//g, '\\')
  : (path: string): string => path;

export class Matcher implements IMatcher {
  public readonly folders: string[];
  public readonly include: string[] = [];
  public readonly exclude: string[] = [];

  private readonly isIncluded: picomatch.Matcher;

  constructor(
    baseFolders: URI[],
    includeGlobs: string[] = ['**/*'],
    excludeGlobs: string[] = []
  ) {
    this.folders = baseFolders.map(toMatcherPathFormat);
    Logger.info('Workspace folders: ', this.folders);

    this.include = includeGlobs.flatMap(glob =>
      asAbsolutePaths(glob, this.folders)
    );
    this.exclude = excludeGlobs.flatMap(glob =>
      asAbsolutePaths(glob, this.folders)
    );

    Logger.info('Glob patterns', {
      includeGlobs: this.include,
      ignoreGlobs: this.exclude,
    });

    this.isIncluded = picomatch(this.include, {
      ignore: this.exclude,
      nocase: true,
      format: toFsPath,
      windows: isWindows,
    });
  }

  match(files: URI[]) {
    return files.filter(f => this.isIncluded(f.toFsPath()));
  }

  isMatch(uri: URI) {
    return this.isIncluded(uri.toFsPath());
  }

  refresh(): Promise<void> {
    return Promise.resolve();
  }
}
