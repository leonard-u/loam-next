import { Config } from '@foam/core';
import { VsCodeFoamConfig } from '../../vscode/config';
import { getTestFoam, getTestLogseqGraph } from '../vscode-mock';
import { setLogseqGraph } from '../../logseq/active-graph';
import { initializeFoamFeatures } from '../foam-extension-test-host';

Config.setDefaultConfig(new VsCodeFoamConfig());

// The extension only runs in a Logseq graph, so the tests do too
setLogseqGraph(getTestLogseqGraph());

// Activate all Foam features once for the entire test suite
await initializeFoamFeatures(await getTestFoam());
