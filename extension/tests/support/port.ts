import { vi } from "vitest";

class FakeEvent<Args extends unknown[]> implements chrome.events.Event<
  (...args: Args) => void
> {
  readonly listeners: ((...args: Args) => void)[] = [];

  addListener = vi.fn((listener: (...args: Args) => void) => {
    this.listeners.push(listener);
  });
  removeListener = vi.fn((listener: (...args: Args) => void) => {
    const at = this.listeners.indexOf(listener);
    if (at >= 0) this.listeners.splice(at, 1);
  });
  hasListener = (listener: (...args: Args) => void) =>
    this.listeners.includes(listener);
  hasListeners = () => this.listeners.length > 0;
  getRules = vi.fn();
  addRules = vi.fn();
  removeRules = vi.fn();
}

export class FakePort implements chrome.runtime.Port {
  readonly posted: unknown[] = [];
  readonly onMessage = new FakeEvent<[unknown, chrome.runtime.Port]>();
  readonly onDisconnect = new FakeEvent<[chrome.runtime.Port]>();
  readonly sender?: chrome.runtime.MessageSender;

  constructor(
    readonly name: string,
    senderUrl?: string,
  ) {
    if (senderUrl !== undefined) this.sender = { url: senderUrl };
  }

  postMessage = vi.fn((message: unknown) => {
    this.posted.push(message);
  });
  disconnect = vi.fn();

  send(message: unknown): void {
    for (const listener of this.onMessage.listeners) listener(message, this);
  }
}
