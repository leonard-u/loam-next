import { Range } from '../model/range';
import { URI } from '../model/uri';
import { WorkspaceTextEdit } from '../services/text-edit';

export interface LintRelatedInfo {
  uri: URI;
  range: Range;
  message: string;
}

export interface LintIssue {
  code: string;
  message: string;
  range: Range;
  fix?: WorkspaceTextEdit[];
  relatedInfo?: LintRelatedInfo[];
}
