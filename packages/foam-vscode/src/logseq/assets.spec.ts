import * as vscode from 'vscode';
import { toVsCodeUri } from '../vscode/utils/vsc-utils';
import {
  deleteFile,
  getUriInWorkspace,
  readFile,
} from '../test/test-utils-vscode';
import { AssetProvider } from './assets';

class ImageItem extends vscode.DataTransferItem {
  constructor(private bytes: Uint8Array, private name: string) {
    super(bytes);
  }
  asFile(): vscode.DataTransferFile {
    return { name: this.name, uri: undefined, data: async () => this.bytes };
  }
}

describe('Pasting images into a Logseq graph', () => {
  it('saves the image to assets/ and links it from the page', async () => {
    const root = getUriInWorkspace('paste-graph');
    const page = root.joinPath('pages', 'Seite.md');
    await vscode.workspace.fs.writeFile(
      toVsCodeUri(page),
      new TextEncoder().encode('- ')
    );
    const document = await vscode.workspace.openTextDocument(toVsCodeUri(page));
    const data = new vscode.DataTransfer();
    data.set(
      'image/png',
      new ImageItem(new Uint8Array([1, 2, 3]), 'image.png')
    );

    const edits = await new AssetProvider(
      root,
      () => 42
    ).provideDocumentPasteEdits(document, [], data);

    expect((edits[0].insertText as vscode.SnippetString).value).toEqual(
      '![image.png](../assets/image_42_0.png)'
    );
    await vscode.workspace.applyEdit(edits[0].additionalEdit);
    const saved = await vscode.workspace.fs.readFile(
      toVsCodeUri(root.joinPath('assets', 'image_42_0.png'))
    );
    expect(Array.from(saved)).toEqual([1, 2, 3]);
    expect(await readFile(page)).toEqual('- ');
    await deleteFile(root);
  });

  it('leaves pages outside the graph and other content to VS Code', async () => {
    const root = getUriInWorkspace('other-graph');
    const outside = getUriInWorkspace('outside.md');
    await vscode.workspace.fs.writeFile(
      toVsCodeUri(outside),
      new TextEncoder().encode('')
    );
    const document = await vscode.workspace.openTextDocument(
      toVsCodeUri(outside)
    );
    const image = new vscode.DataTransfer();
    image.set('image/png', new ImageItem(new Uint8Array([1]), 'a.png'));
    const provider = new AssetProvider(root);
    expect(
      await provider.provideDocumentPasteEdits(document, [], image)
    ).toBeUndefined();
    await deleteFile(outside);
  });
});
