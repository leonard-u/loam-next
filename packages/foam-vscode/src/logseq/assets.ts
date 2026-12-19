import * as vscode from 'vscode';
import { URI, assetFileName, assetLink, assetUri } from '@foam/core';
import { fromVsCodeUri, toVsCodeUri } from '../vscode/utils/vsc-utils';

const TITLE = 'Insert image into assets';

/** The kind of edit, which `editor.pasteAs.preferences` puts first */
export const assetEditKind = () =>
  vscode.DocumentDropOrPasteEditKind.Empty.append(
    'markdown',
    'link',
    'image',
    'logseq'
  );

/** Saves pasted or dropped images to the graph's `assets/` and links them */
export class AssetProvider
  implements vscode.DocumentPasteEditProvider, vscode.DocumentDropEditProvider
{
  constructor(private root: URI, private now = () => Date.now()) {}

  private async edit(
    document: vscode.TextDocument,
    dataTransfer: vscode.DataTransfer
  ) {
    const page = fromVsCodeUri(document.uri);
    if (!page.path.startsWith(this.root.path + '/')) {
      return undefined;
    }
    const files: vscode.DataTransferFile[] = [];
    dataTransfer.forEach((item, mime) => {
      const file = mime.startsWith('image/') ? item.asFile() : undefined;
      if (file) {
        files.push(file);
      }
    });
    if (!files.length) {
      return undefined;
    }
    const time = this.now();
    const additionalEdit = new vscode.WorkspaceEdit();
    const links = await Promise.all(
      files.map(async (file, n) => {
        const name = file.name || 'image.png';
        const asset = assetUri(this.root, assetFileName(name, time, n));
        additionalEdit.createFile(toVsCodeUri(asset), {
          contents: await file.data(),
        });
        return assetLink(page, asset, name);
      })
    );
    return {
      insertText: new vscode.SnippetString().appendText(links.join(' ')),
      additionalEdit,
    };
  }

  async provideDocumentPasteEdits(
    document: vscode.TextDocument,
    _ranges: readonly vscode.Range[],
    dataTransfer: vscode.DataTransfer
  ) {
    const found = await this.edit(document, dataTransfer);
    if (!found) {
      return undefined;
    }
    const edit = new vscode.DocumentPasteEdit(
      found.insertText,
      TITLE,
      assetEditKind()
    );
    edit.additionalEdit = found.additionalEdit;
    return [edit];
  }

  async provideDocumentDropEdits(
    document: vscode.TextDocument,
    _position: vscode.Position,
    dataTransfer: vscode.DataTransfer
  ) {
    const found = await this.edit(document, dataTransfer);
    if (!found) {
      return undefined;
    }
    const edit = new vscode.DocumentDropEdit(
      found.insertText,
      TITLE,
      assetEditKind()
    );
    edit.additionalEdit = found.additionalEdit;
    return edit;
  }
}

export function registerAssets(root: URI): vscode.Disposable[] {
  const provider = new AssetProvider(root);
  const selector = { language: 'markdown' };
  const kinds = [assetEditKind()];
  return [
    vscode.languages.registerDocumentPasteEditProvider(selector, provider, {
      providedPasteEditKinds: kinds,
      pasteMimeTypes: ['image/*'],
    }),
    vscode.languages.registerDocumentDropEditProvider(selector, provider, {
      providedDropEditKinds: kinds,
      dropMimeTypes: ['image/*'],
    }),
  ];
}
