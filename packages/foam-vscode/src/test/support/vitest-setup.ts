import { workspace } from 'vscode';
import { Config } from '@foam/core';
import { VsCodeFoamConfig } from '../../vscode/config';
import { getTestFoam, getTestLogseqGraph } from '../vscode-mock';
import { setLogseqGraph } from '../../logseq/active-graph';
import { initializeFoamFeatures } from '../foam-extension-test-host';

Config.setDefaultConfig(new VsCodeFoamConfig());

// The extension only runs in a Logseq graph, so the tests do too
setLogseqGraph(getTestLogseqGraph());

// Only the test of this setting opens the journal on start
await workspace.getConfiguration().update('lovs.journal.openOnStartup', false);

// Activate all Foam features once for the entire test suite
await initializeFoamFeatures(await getTestFoam());
