import { ExtensionContext } from 'vscode';
import { Foam } from '@foam/core';
import { FoamFeatureResult } from '../../../types';
import { getTemplates } from '../../services/template-service';
import createNote from './create-note';
import placeholders from './placeholders';
import backlinks from './connections';

export default async function activate(
  context: ExtensionContext,
  foamPromise: Promise<Foam>
): Promise<FoamFeatureResult> {
  await createNote(context, foamPromise);
  await placeholders(context, foamPromise);
  await backlinks(context, foamPromise);

  const numTemplates = (await getTemplates()).length;
  return {
    telemetry: { numTemplates: String(numTemplates) },
  };
}
