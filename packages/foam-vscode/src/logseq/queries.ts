import * as vscode from 'vscode';
import { UnsupportedQueryError, findQueries, runQuery } from '@foam/core';
import { toVsCodeUri } from '../vscode/utils/vsc-utils';
import { BlockIndex } from './block-index';

/** Shows above each `{{query …}}` how many results it has; a click lists them */
export class QueryLensProvider implements vscode.CodeLensProvider {
  private emitter = new vscode.EventEmitter<void>();
  onDidChangeCodeLenses = this.emitter.event;

  constructor(private index: BlockIndex) {
    index.onDidChange(() => this.emitter.fire());
  }

  async provideCodeLenses(
    document: vscode.TextDocument
  ): Promise<vscode.CodeLens[]> {
    const lenses: vscode.CodeLens[] = [];
    for (let line = 0; line < document.lineCount; line++) {
      const { text } = document.lineAt(line);
      if (/#\+BEGIN_QUERY/i.test(text)) {
        lenses.push(
          new vscode.CodeLens(new vscode.Range(line, 0, line, text.length), {
            title: 'Advanced queries only run in Logseq',
            command: '',
          })
        );
      }
      for (const { start, end, query } of findQueries(text)) {
        const range = new vscode.Range(line, start, line, end);
        lenses.push(
          new vscode.CodeLens(range, await this.command(document, range, query))
        );
      }
    }
    return lenses;
  }

  private async command(
    document: vscode.TextDocument,
    range: vscode.Range,
    query: string
  ): Promise<vscode.Command> {
    try {
      const results = runQuery(
        query,
        await this.index.getPages(),
        this.index.queryContext()
      );
      if (!results.length) {
        return { title: 'No results', command: '' };
      }
      const locations = results.map(({ page, block }) => {
        const line = block?.line ?? 0;
        return new vscode.Location(
          toVsCodeUri(page.uri),
          new vscode.Range(line, 0, line, 0)
        );
      });
      return {
        title: `$(search) ${results.length} ${
          results.length === 1 ? 'result' : 'results'
        }`,
        command: 'editor.action.showReferences',
        arguments: [document.uri, range.start, locations],
      };
    } catch (e) {
      if (e instanceof UnsupportedQueryError) {
        return { title: `Query not run: ${e.message}`, command: '' };
      }
      throw e;
    }
  }
}
