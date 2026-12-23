import * as vscode from 'vscode';
import {
  LogseqBlock,
  UnsupportedQueryError,
  findAdvancedQueries,
  findQueries,
  runAdvancedQuery,
  runQuery,
} from '@lovs/core';
import { fromVsCodeUri, toVsCodeUri } from '../vscode/utils/vsc-utils';
import { IndexedPage } from './block-index';
import { BlockIndex } from './block-index';

/** Shows above each query how many results it has; a click lists them */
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
    const lines = document.getText().split(/\r?\n/);
    const pages = await this.index.getPages();
    const ctx = this.index.queryContext();
    const advanced = findAdvancedQueries(lines);
    lines.forEach((text, line) => {
      const query = advanced.find(q => q.start === line);
      if (query) {
        const here = this.index.pageAt(fromVsCodeUri(document.uri))?.name;
        const range = new vscode.Range(line, 0, line, text.length);
        lenses.push(
          new vscode.CodeLens(
            range,
            this.command(document, range, () =>
              runAdvancedQuery(query.text, pages, ctx, here)
            )
          )
        );
      }
      for (const { start, end, query } of findQueries(text)) {
        const range = new vscode.Range(line, start, line, end);
        lenses.push(
          new vscode.CodeLens(
            range,
            this.command(document, range, () => runQuery(query, pages, ctx))
          )
        );
      }
    });
    return lenses;
  }

  private command(
    document: vscode.TextDocument,
    range: vscode.Range,
    run: () => Array<{ page: IndexedPage; block: LogseqBlock | null }>
  ): vscode.Command {
    try {
      const results = run();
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
