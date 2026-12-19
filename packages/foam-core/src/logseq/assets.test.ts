import { URI } from '../model/uri';
import { assetFileName, assetLink, assetUri } from './assets';

const ROOT = URI.file('/graph');

describe('assets', () => {
  it('names a file the way Logseq does', () => {
    expect(assetFileName('image.png', 1766160000000)).toEqual(
      'image_1766160000000_0.png'
    );
    expect(assetFileName('Bild vom Strand.JPG', 1)).toEqual(
      'Bild_vom_Strand_1_0.jpg'
    );
    expect(assetFileName('', 1)).toEqual('image_1_0.png');
    expect(assetFileName('a.png', 1, 2)).toEqual('a_1_2.png');
  });

  it('puts assets in the graph’s assets folder', () => {
    expect(assetUri(ROOT, 'image_1_0.png').path).toEqual(
      '/graph/assets/image_1_0.png'
    );
  });

  it('links an asset relative to the page', () => {
    const asset = assetUri(ROOT, 'image_1_0.png');
    expect(
      assetLink(ROOT.joinPath('pages', 'Projekt.md'), asset, 'image.png')
    ).toEqual('![image.png](../assets/image_1_0.png)');
    expect(
      assetLink(ROOT.joinPath('journals', '2026_12_19.md'), asset, 'x [1].png')
    ).toEqual('![x 1.png](../assets/image_1_0.png)');
  });
});
