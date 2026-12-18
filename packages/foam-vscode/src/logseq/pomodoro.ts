import * as vscode from 'vscode';

type Phase = 'idle' | 'work' | 'break';

/** A focus timer: rounds of work and breaks, counted in the status bar */
export class Pomodoro implements vscode.Disposable {
  phase: Phase = 'idle';
  paused = false;
  /** Milliseconds left; set while paused, else derived from `endsAt` */
  private left = 0;
  private endsAt = 0;
  private timer: ReturnType<typeof setInterval> | undefined;
  readonly item: vscode.StatusBarItem;

  constructor(private now = () => Date.now()) {
    this.item = vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Left,
      -100
    );
    this.item.command = 'logseq.pomodoro.toggle';
    this.render();
    this.item.show();
  }

  private minutes(kind: 'workMinutes' | 'breakMinutes', fallback: number) {
    const value = vscode.workspace
      .getConfiguration('logseq.pomodoro')
      .get<number>(kind);
    return (value && value > 0 ? value : fallback) * 60 * 1000;
  }

  remaining(): number {
    return this.paused ? this.left : Math.max(0, this.endsAt - this.now());
  }

  start(phase: 'work' | 'break') {
    this.phase = phase;
    this.paused = false;
    this.endsAt =
      this.now() +
      (phase === 'work'
        ? this.minutes('workMinutes', 25)
        : this.minutes('breakMinutes', 5));
    clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), 1000);
    this.render();
  }

  toggle() {
    if (this.phase === 'idle') {
      this.start('work');
    } else if (this.paused) {
      this.paused = false;
      this.endsAt = this.now() + this.left;
      this.render();
    } else {
      this.left = this.remaining();
      this.paused = true;
      this.render();
    }
  }

  stop() {
    clearInterval(this.timer);
    this.timer = undefined;
    this.phase = 'idle';
    this.paused = false;
    this.render();
  }

  /** Checks the time; ends the phase when it is up */
  tick(): Promise<void> | void {
    if (this.phase === 'idle' || this.paused) {
      return;
    }
    if (this.remaining() > 0) {
      this.render();
      return;
    }
    const ended = this.phase;
    this.stop();
    return this.announce(ended);
  }

  private async announce(ended: 'work' | 'break') {
    const next = ended === 'work' ? 'Start break' : 'Start next round';
    const choice = await vscode.window.showInformationMessage(
      ended === 'work'
        ? 'Pomodoro done. Time for a break.'
        : 'Break over. Ready for the next round?',
      next
    );
    if (choice === next && this.phase === 'idle') {
      this.start(ended === 'work' ? 'break' : 'work');
    }
  }

  render() {
    if (this.phase === 'idle') {
      this.item.text = '$(clock)';
      this.item.tooltip = 'Start a pomodoro';
      return;
    }
    const seconds = Math.ceil(this.remaining() / 1000);
    const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(
      2,
      '0'
    )}`;
    const icon = this.paused
      ? '$(debug-pause)'
      : this.phase === 'work'
      ? '$(clock)'
      : '$(coffee)';
    this.item.text = `${icon} ${time}`;
    this.item.tooltip = `${this.phase === 'work' ? 'Focus' : 'Break'}${
      this.paused ? ', paused' : ''
    }. Click to ${this.paused ? 'go on' : 'pause'}.`;
  }

  dispose() {
    clearInterval(this.timer);
    this.item.dispose();
  }
}

export function registerPomodoro(): vscode.Disposable[] {
  const pomodoro = new Pomodoro();
  return [
    pomodoro,
    vscode.commands.registerCommand('logseq.pomodoro.toggle', () =>
      pomodoro.toggle()
    ),
    vscode.commands.registerCommand('logseq.pomodoro.stop', () =>
      pomodoro.stop()
    ),
  ];
}
