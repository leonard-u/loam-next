import * as vscode from 'vscode';
import { Foam, LogseqGraph, monthWeeks } from '@foam/core';

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export interface CalendarModel {
  title: string;
  weekdays: string[];
  weeks: Array<
    Array<{
      iso: string;
      day: number;
      inMonth: boolean;
      hasJournal: boolean;
      isToday: boolean;
    }>
  >;
}

export function calendarModel(
  year: number,
  month: number,
  startOfWeek: number,
  journals: Set<string>,
  today: Date
): CalendarModel {
  return {
    title: `${MONTHS[month]} ${year}`,
    weekdays: Array.from(
      { length: 7 },
      (_, i) => WEEKDAYS[(startOfWeek + i) % 7]
    ),
    weeks: monthWeeks(year, month, startOfWeek).map(week =>
      week.map(d => ({
        iso: iso(d),
        day: d.getDate(),
        inMonth: d.getMonth() === month,
        hasJournal: journals.has(iso(d)),
        isToday: iso(d) === iso(today),
      }))
    ),
  };
}

/** A month in the sidebar; days with a journal have a dot */
export class CalendarViewProvider implements vscode.WebviewViewProvider {
  private view: vscode.WebviewView | undefined;
  private shown = new Date();

  constructor(
    private foam: Foam,
    private graph: LogseqGraph,
    private openJournal: (date: Date) => Promise<unknown>
  ) {}

  private journals(): Set<string> {
    const found = new Set<string>();
    for (const r of this.foam.workspace.list()) {
      const date = this.graph.journalDate(r.uri);
      if (date) {
        found.add(iso(date));
      }
    }
    return found;
  }

  model(): CalendarModel {
    return calendarModel(
      this.shown.getFullYear(),
      this.shown.getMonth(),
      this.graph.config.startOfWeek,
      this.journals(),
      new Date()
    );
  }

  update() {
    this.view?.webview.postMessage({ type: 'model', model: this.model() });
  }

  async onMessage(message: { type: string; iso?: string; delta?: number }) {
    if (message.type === 'ready') {
      this.update();
    } else if (message.type === 'month') {
      this.shown =
        message.delta === 0
          ? new Date()
          : new Date(
              this.shown.getFullYear(),
              this.shown.getMonth() + message.delta,
              1
            );
      this.update();
    } else if (message.type === 'open' && message.iso) {
      const [y, m, d] = message.iso.split('-').map(Number);
      await this.openJournal(new Date(y, m - 1, d));
      this.update();
    }
  }

  resolveWebviewView(view: vscode.WebviewView) {
    this.view = view;
    view.webview.options = { enableScripts: true };
    view.webview.onDidReceiveMessage(m => this.onMessage(m));
    view.onDidChangeVisibility?.(() => view.visible && this.update());
    view.webview.html = calendarHtml(nonce());
  }
}

const nonce = () =>
  Array.from({ length: 24 }, () =>
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.charAt(
      Math.floor(Math.random() * 62)
    )
  ).join('');

export const calendarHtml = (n: string) => `<!DOCTYPE html>
<html><head><meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${n}'; script-src 'nonce-${n}';">
<style nonce="${n}">
body { padding: 6px 8px; font-family: var(--vscode-font-family); font-size: var(--vscode-font-size); color: var(--vscode-foreground); }
header { display: flex; align-items: center; gap: 4px; margin-bottom: 6px; }
header strong { flex: 1; }
button { background: none; border: 1px solid transparent; color: inherit; border-radius: 4px; cursor: pointer; padding: 2px 6px; font: inherit; }
button:hover { background: var(--vscode-toolbar-hoverBackground); }
button:focus-visible { outline: 1px solid var(--vscode-focusBorder); }
table { width: 100%; border-collapse: collapse; table-layout: fixed; }
th { font-weight: normal; opacity: .7; font-size: .85em; padding-bottom: 2px; }
td { text-align: center; padding: 1px; }
td button { width: 100%; padding: 4px 0 6px; position: relative; font-variant-numeric: tabular-nums; }
td button.out { opacity: .4; }
td button.today { border-color: var(--vscode-focusBorder); font-weight: bold; }
td button.journal::after { content: ''; position: absolute; left: 50%; bottom: 2px; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: var(--vscode-textLink-foreground); }
</style></head><body>
<header>
  <button id="prev" aria-label="Previous month">‹</button>
  <strong id="title" aria-live="polite"></strong>
  <button id="today">Today</button>
  <button id="next" aria-label="Next month">›</button>
</header>
<table><thead><tr id="weekdays"></tr></thead><tbody id="weeks"></tbody></table>
<script nonce="${n}">
const vscode = acquireVsCodeApi();
const send = m => vscode.postMessage(m);
document.getElementById('prev').onclick = () => send({ type: 'month', delta: -1 });
document.getElementById('next').onclick = () => send({ type: 'month', delta: 1 });
document.getElementById('today').onclick = () => send({ type: 'month', delta: 0 });
window.addEventListener('message', e => {
  if (e.data.type !== 'model') return;
  const m = e.data.model;
  document.getElementById('title').textContent = m.title;
  const head = document.getElementById('weekdays');
  head.replaceChildren(...m.weekdays.map(w => { const th = document.createElement('th'); th.textContent = w; return th; }));
  const body = document.getElementById('weeks');
  body.replaceChildren(...m.weeks.map(week => {
    const tr = document.createElement('tr');
    for (const d of week) {
      const td = document.createElement('td');
      const b = document.createElement('button');
      b.textContent = d.day;
      b.title = d.iso + (d.hasJournal ? '' : ' (no journal yet)');
      b.className = [d.inMonth ? '' : 'out', d.isToday ? 'today' : '', d.hasJournal ? 'journal' : ''].join(' ');
      b.onclick = () => send({ type: 'open', iso: d.iso });
      td.appendChild(b); tr.appendChild(td);
    }
    return tr;
  }));
});
send({ type: 'ready' });
</script></body></html>`;

export function registerCalendar(
  foam: Foam,
  graph: LogseqGraph,
  openJournal: (date: Date) => Promise<unknown>
): vscode.Disposable[] {
  const provider = new CalendarViewProvider(foam, graph, openJournal);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(() => provider.update(), 300);
  };
  return [
    vscode.window.registerWebviewViewProvider('logseq.calendar', provider),
    foam.workspace.onDidAdd(later),
    foam.workspace.onDidDelete(later),
    { dispose: () => clearTimeout(timer) },
  ];
}
