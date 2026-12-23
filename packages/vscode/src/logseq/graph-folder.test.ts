import { findGraphFolder, UnreadableGraphConfig } from './graph-folder';

describe('findGraphFolder', () => {
  it('finds the graph in the second of two folders', async () => {
    const configs: Record<string, string | undefined> = {
      notes: undefined,
      garden: '{:journal/page-title-format "yyyy-MM-dd"}',
    };

    const found = await findGraphFolder(
      ['notes', 'garden'],
      async folder => configs[folder]
    );

    expect(found).toEqual({
      folder: 'garden',
      config: '{:journal/page-title-format "yyyy-MM-dd"}',
    });
  });

  it('finds nothing when no folder holds a graph', async () => {
    expect(
      await findGraphFolder(['notes', 'code'], async () => undefined)
    ).toBeUndefined();
  });

  it('reports the folder and the cause when a config cannot be read', async () => {
    const cause = new Error('permission denied');

    const error = await findGraphFolder(['garden'], async () => {
      throw cause;
    }).catch(e => e);

    expect(error).toBeInstanceOf(UnreadableGraphConfig);
    expect(error.folder).toEqual('garden');
    expect(error.cause).toBe(cause);
  });
});
