import { Window } from "happy-dom";

type DomOptions = {
  fetchImpl?: typeof fetch;
  openImpl?: typeof open;
  intersectionObserverImpl?: typeof IntersectionObserver;
  /** Runs after the document is written but before its scripts execute. */
  beforeScripts?: (window: Window) => void;
};

export function mountHtmlDocument(html: string, options: DomOptions = {}) {
  const window = new Window({ url: "http://localhost" });
  const previous = {
    window: globalThis.window,
    document: globalThis.document,
    Node: (globalThis as any).Node,
    DOMParser: (globalThis as any).DOMParser,
    HTMLElement: (globalThis as any).HTMLElement,
    HTMLInputElement: (globalThis as any).HTMLInputElement,
    HTMLTextAreaElement: (globalThis as any).HTMLTextAreaElement,
    HTMLAnchorElement: (globalThis as any).HTMLAnchorElement,
    HTMLButtonElement: (globalThis as any).HTMLButtonElement,
    HTMLDialogElement: (globalThis as any).HTMLDialogElement,
    HTMLFormElement: (globalThis as any).HTMLFormElement,
    DocumentFragment: (globalThis as any).DocumentFragment,
    Event: (globalThis as any).Event,
    KeyboardEvent: (globalThis as any).KeyboardEvent,
    MouseEvent: (globalThis as any).MouseEvent,
    IntersectionObserver: (globalThis as any).IntersectionObserver,
    fetch: globalThis.fetch,
    open: (globalThis as any).open,
    localStorage: (globalThis as any).localStorage,
  };

  const intersectionObserver =
    options.intersectionObserverImpl ??
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    };

  const fetchMock =
    options.fetchImpl ??
    (async () => new window.Response(null, { status: 204 }));

  const openMock = options.openImpl ?? (() => undefined);

  (globalThis as any).window = window as any;
  (globalThis as any).document = window.document as any;
  (globalThis as any).Node = window.Node as any;
  (globalThis as any).DOMParser = window.DOMParser as any;
  (globalThis as any).HTMLElement = window.HTMLElement as any;
  (globalThis as any).HTMLInputElement = window.HTMLInputElement as any;
  (globalThis as any).HTMLTextAreaElement = window.HTMLTextAreaElement as any;
  (globalThis as any).HTMLAnchorElement = window.HTMLAnchorElement as any;
  (globalThis as any).HTMLButtonElement = window.HTMLButtonElement as any;
  (globalThis as any).HTMLDialogElement = window.HTMLDialogElement as any;
  (globalThis as any).HTMLFormElement = window.HTMLFormElement as any;
  (globalThis as any).DocumentFragment = window.DocumentFragment as any;
  (globalThis as any).Event = window.Event as any;
  (globalThis as any).KeyboardEvent = window.KeyboardEvent as any;
  (globalThis as any).MouseEvent = window.MouseEvent as any;
  (globalThis as any).IntersectionObserver = intersectionObserver as any;
  (globalThis as any).fetch = fetchMock as any;
  (window as any).fetch = fetchMock as any;
  (window as any).open = openMock as any;
  (globalThis as any).open = openMock as any;
  // Share one storage between the page scripts (which reference the global
  // `localStorage`) and tests (which read `window.localStorage`).
  (globalThis as any).localStorage = window.localStorage as any;

  window.document.write(html);
  window.document.close();

  options.beforeScripts?.(window);

  for (const scriptEl of window.document.querySelectorAll("script")) {
    if (scriptEl.textContent) {
      const run = new Function(scriptEl.textContent);
      run();
    }
  }

  // Ensure any DOMContentLoaded listeners run.
  window.document.dispatchEvent(new window.Event("DOMContentLoaded"));

  const restore = () => {
    (globalThis as any).window = previous.window;
    (globalThis as any).document = previous.document;
    (globalThis as any).Node = previous.Node;
    (globalThis as any).DOMParser = previous.DOMParser;
    (globalThis as any).HTMLElement = previous.HTMLElement;
    (globalThis as any).HTMLInputElement = previous.HTMLInputElement;
    (globalThis as any).HTMLTextAreaElement = previous.HTMLTextAreaElement;
    (globalThis as any).HTMLAnchorElement = previous.HTMLAnchorElement;
    (globalThis as any).HTMLButtonElement = previous.HTMLButtonElement;
    (globalThis as any).HTMLDialogElement = previous.HTMLDialogElement;
    (globalThis as any).HTMLFormElement = previous.HTMLFormElement;
    (globalThis as any).DocumentFragment = previous.DocumentFragment;
    (globalThis as any).Event = previous.Event;
    (globalThis as any).KeyboardEvent = previous.KeyboardEvent;
    (globalThis as any).MouseEvent = previous.MouseEvent;
    (globalThis as any).IntersectionObserver = previous.IntersectionObserver;
    (globalThis as any).fetch = previous.fetch;
    (globalThis as any).open = previous.open;
    (globalThis as any).localStorage = previous.localStorage;
  };

  return { window, document: window.document, restore, fetchMock, openMock };
}
