import { Uri } from 'vscode';
import { merge } from 'lodash';

export interface CommandDescriptor<T> {
  name: string;
  params: T;
}

export function commandAsURI<T>(command: CommandDescriptor<T>) {
  return Uri.parse(`command:${command.name}`, null).with({
    query: encodeURIComponent(JSON.stringify(command.params)),
  });
}
