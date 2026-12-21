import { otherExtensionNotice } from './other-extensions';

const enabled =
  (...ids: string[]) =>
  (id: string) =>
    ids.includes(id);

describe('otherExtensionNotice', () => {
  it('names Foam when Foam is enabled', () => {
    expect(otherExtensionNotice(enabled('foam.foam-vscode'), false)).toEqual({
      message:
        'Foam is enabled in this workspace, so completion, hovers and link warnings appear twice. Disable it for this workspace in the Extensions view.',
      ids: ['foam.foam-vscode'],
    });
  });

  it('names Loam when Loam is enabled', () => {
    expect(otherExtensionNotice(enabled('ciceroisback.loam'), false)).toEqual({
      message:
        'Loam is enabled in this workspace, so completion, hovers and link warnings appear twice. Disable it for this workspace in the Extensions view.',
      ids: ['ciceroisback.loam'],
    });
  });

  it('names both in one message when both are enabled', () => {
    expect(
      otherExtensionNotice(
        enabled('foam.foam-vscode', 'ciceroisback.loam'),
        false
      )
    ).toEqual({
      message:
        'Foam and Loam are enabled in this workspace, so completion, hovers and link warnings appear twice. Disable them for this workspace in the Extensions view.',
      ids: ['foam.foam-vscode', 'ciceroisback.loam'],
    });
  });

  it('shows nothing once dismissed', () => {
    expect(
      otherExtensionNotice(
        enabled('foam.foam-vscode', 'ciceroisback.loam'),
        true
      )
    ).toBeUndefined();
  });

  it('shows nothing when neither is enabled', () => {
    expect(otherExtensionNotice(enabled(), false)).toBeUndefined();
  });
});
