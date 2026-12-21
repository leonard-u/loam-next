import { Config } from '@foam/core';
import { VsCodeFoamConfig } from '../../vscode/config';
import { getTestFoam } from '../vscode-mock';
import { initializeFoamFeatures } from '../foam-extension-test-host';

Config.setDefaultConfig(new VsCodeFoamConfig());

// Activate all Foam features once for the entire test suite
await initializeFoamFeatures(await getTestFoam());
