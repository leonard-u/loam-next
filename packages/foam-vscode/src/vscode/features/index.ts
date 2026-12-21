import { FoamFeature } from '../../types';
import dailyNotes from './daily-notes';
import editing from './editing';
import navigation from './navigation';
import notes from './notes';
import tags from './tags';
import preview from './preview';
import graphWebview from './graph-webview';
import lint from './lint';
import logseq from '../../logseq';
import whatsNew from './whats-new';

export const features: FoamFeature[] = [
  dailyNotes,
  editing,
  navigation,
  notes,
  tags,
  preview,
  graphWebview,
  lint,
  logseq,
  whatsNew,
];
