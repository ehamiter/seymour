import { describe, expect, it } from "bun:test";
import "./test/setup";
import { renderHome } from "./html";
import { mountHtmlDocument } from "./test/dom-helpers";

const feed = {
  id: 1,
  url: "https://example.com/feed",
  title: "Example Feed",
  site_url: "https://example.com",
  etag: null,
  last_modified: null,
  last_fetched_at: null,
  fetch_error: null,
  created_at: new Date().toISOString(),
  raw: null,
  unread_count: 2,
} as const;

const entries = [
  {
    id: 21,
    feed_id: 1,
    guid: "first",
    url: "https://example.com/first",
    title: "First entry",
    author: null,
    summary: "<p>First</p>",
    published_at: "2024-01-02T00:00:00.000Z",
    fetched_at: "2024-01-02T00:00:00.000Z",
    read_at: null,
    starred_at: null,
    sort_key: 2,
    unread: 1,
    raw: {},
    feed_title: "Example Feed",
    feed_url: "https://example.com/feed",
  },
  {
    id: 22,
    feed_id: 1,
    guid: "second",
    url: "https://example.com/second",
    title: "Second entry",
    author: null,
    summary: "<p>Second</p>",
    published_at: "2024-01-01T00:00:00.000Z",
    fetched_at: "2024-01-01T00:00:00.000Z",
    read_at: null,
    starred_at: null,
    sort_key: 1,
    unread: 1,
    raw: {},
    feed_title: "Example Feed",
    feed_url: "https://example.com/feed",
  },
];

describe("keyboard shortcuts", () => {
  it("navigates entries and triggers actions", async () => {
    const html = renderHome({ entries, feeds: [feed] });
    const fetchCalls: Array<{ input: RequestInfo | URL; init?: RequestInit }> = [];
    const fetchMock: typeof fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      fetchCalls.push({ input, init });
      return new Response(null, { status: 204 });
    }) as any;

    const opened: Array<[string | undefined, string | undefined]> = [];
    const openMock = ((url?: string, target?: string) => {
      opened.push([url, target]);
      return undefined;
    }) as typeof open;

    const ctx = mountHtmlDocument(html, { fetchImpl: fetchMock, openImpl: openMock });
    try {
      const entryEls = Array.from(ctx.document.querySelectorAll<HTMLElement>("article.entry"));
      expect(entryEls.length).toBe(2);

      // Move down to the second entry (which marks the first as read).
      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "j" }));
      expect(ctx.document.activeElement).toBe(entryEls[1]);
      expect(entryEls[0].dataset.read).toBe("1");
      // First fetch call marks the first entry as read
      const markReadCall = fetchCalls.find((call) => String(call.input).includes(`/entries/${entryEls[0].dataset.entryId}/read`));
      expect(markReadCall).toBeDefined();

      // Mark the focused entry as read.
      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "m" }));
      expect(entryEls[1].dataset.read).toBe("1");
      // Should have a fetch call to mark the second entry as read
      const markReadCall2 = fetchCalls.find((call) => String(call.input).includes(`/entries/${entryEls[1].dataset.entryId}/read`));
      expect(markReadCall2).toBeDefined();

      // Mark entries above pivot as read.
      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "M" }));
      await Promise.resolve();
      expect(entryEls[0].dataset.read).toBe("1");
      expect(entryEls[1].dataset.read).toBe("1");

      // Trigger refresh via keyboard.
      const refreshForm = ctx.document.querySelector<HTMLFormElement>('form[action="/refresh"]');
      let submitted = 0;
      if (refreshForm) {
        refreshForm.requestSubmit = () => {
          submitted += 1;
        };
        refreshForm.submit = () => {
          submitted += 1;
        };
      }
      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "r" }));
      expect(submitted).toBe(1);

      // Navigate to all feeds (we just verify it attempts to set location).
      let navigatedTo: string | undefined;
      Object.defineProperty(ctx.window, "location", {
        value: { ...ctx.window.location, set href(url: string) { navigatedTo = url; } },
        writable: true,
      });
      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "a" }));
      expect(navigatedTo).toBe("/");

      // Open the current entry in a new tab.
      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "v" }));
      expect(opened.length).toBe(1);
      expect(opened[0][0]).toBe(entries[1].url);
    } finally {
      ctx.restore();
    }
  });

  it("toggles the shortcuts dialog with ?", () => {
    const html = renderHome({ entries, feeds: [feed] });
    const ctx = mountHtmlDocument(html);
    try {
      const dialog = ctx.document.querySelector<HTMLDialogElement>("dialog[data-shortcuts-dialog]");
      expect(dialog).not.toBeNull();
      expect(dialog?.open).toBe(false);
      // Esc and click-outside are handled natively via closedby="any".
      expect(dialog?.getAttribute("closedby")).toBe("any");

      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "?" }));
      expect(dialog?.open).toBe(true);

      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "?" }));
      expect(dialog?.open).toBe(false);
    } finally {
      ctx.restore();
    }
  });

  it("asks for confirmation in a dialog before submitting destructive forms", () => {
    const html = renderHome({ entries, feeds: [feed] });
    const ctx = mountHtmlDocument(html);
    try {
      const dialog = ctx.document.querySelector<HTMLDialogElement>("dialog[data-confirm-dialog]");
      const form = ctx.document.querySelector<HTMLFormElement>('form[action="/feeds/1/delete"]');
      expect(dialog).not.toBeNull();
      expect(form).not.toBeNull();
      expect(form?.hasAttribute("onsubmit")).toBe(false);

      let submitted = 0;
      form!.submit = () => {
        submitted += 1;
      };

      const submitEvent = new ctx.window.Event("submit", { bubbles: true, cancelable: true });
      form!.dispatchEvent(submitEvent);
      expect(submitEvent.defaultPrevented).toBe(true);
      expect(dialog?.open).toBe(true);
      expect(dialog?.querySelector("[data-confirm-message]")?.textContent).toBe("Remove this subscription?");

      // Shortcuts don't fire behind the open dialog.
      const before = ctx.document.querySelector(".entry.current")?.getAttribute("data-entry-id") ?? null;
      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "j" }));
      expect(ctx.document.querySelector(".entry.current")?.getAttribute("data-entry-id") ?? null).toBe(before);

      // Dismissing (Esc / Cancel / click outside) leaves the form alone.
      dialog!.close("cancel");
      expect(submitted).toBe(0);

      form!.dispatchEvent(new ctx.window.Event("submit", { bubbles: true, cancelable: true }));
      dialog!.close("confirm");
      expect(submitted).toBe(1);
    } finally {
      ctx.restore();
    }
  });

  it("toggles star on current entry with 's' key", async () => {
    const html = renderHome({ entries, feeds: [feed] });
    const fetchCalls: Array<{ input: RequestInfo | URL; init?: RequestInit }> = [];
    const fetchMock: typeof fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      fetchCalls.push({ input, init });
      return new Response(JSON.stringify({ starred: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as any;

    const ctx = mountHtmlDocument(html, { fetchImpl: fetchMock });
    try {
      const entryEls = Array.from(ctx.document.querySelectorAll<HTMLElement>("article.entry"));
      expect(entryEls[0].dataset.starred).toBe("0");

      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "s" }));

      const starCall = fetchCalls.find((c) => String(c.input).includes("/star"));
      expect(starCall).toBeDefined();

      // Wait for optimistic update and fetch response
      await Promise.resolve();
      await Promise.resolve();
      expect(entryEls[0].dataset.starred).toBe("1");
    } finally {
      ctx.restore();
    }
  });

  it("toggles dark mode with the 'd' key and can return to the system setting", () => {
    const html = renderHome({ entries, feeds: [feed] });
    const ctx = mountHtmlDocument(html);
    try {
      const meta = ctx.document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
      const input = ctx.document.querySelector<HTMLInputElement>("#mode-toggle-input");
      const system = ctx.window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      const opposite = system === "dark" ? "light" : "dark";

      // Default: follow the OS, nothing stored.
      expect(meta?.getAttribute("content")).toBe("light dark");
      expect(ctx.window.localStorage.getItem("seymour-mode")).toBeNull();
      expect(input?.checked).toBe(system === "dark");

      // First toggle pins the opposite of what is shown.
      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "d" }));
      expect(meta?.getAttribute("content")).toBe(opposite);
      expect(ctx.window.localStorage.getItem("seymour-mode")).toBe(opposite);
      expect(input?.checked).toBe(opposite === "dark");

      // Toggling back clears the override instead of pinning the OS value.
      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "d" }));
      expect(meta?.getAttribute("content")).toBe("light dark");
      expect(ctx.window.localStorage.getItem("seymour-mode")).toBeNull();
    } finally {
      ctx.restore();
    }
  });

  it("navigates to favorites with 'f' key", () => {
    const html = renderHome({ entries, feeds: [feed] });
    const ctx = mountHtmlDocument(html);
    try {
      let navigatedTo: string | undefined;
      Object.defineProperty(ctx.window, "location", {
        value: { ...ctx.window.location, set href(url: string) { navigatedTo = url; } },
        writable: true,
      });
      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "f" }));
      expect(navigatedTo).toBe("/?show=favorites");
    } finally {
      ctx.restore();
    }
  });

  it("marks entry as read when clicked", async () => {
    const html = renderHome({ entries, feeds: [feed] });
    const fetchCalls: Array<{ input: RequestInfo | URL; init?: RequestInit }> = [];
    const fetchMock: typeof fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      fetchCalls.push({ input, init });
      return new Response(null, { status: 204 });
    }) as any;

    const ctx = mountHtmlDocument(html, { fetchImpl: fetchMock });
    try {
      const entryEls = Array.from(ctx.document.querySelectorAll<HTMLElement>("article.entry"));
      expect(entryEls.length).toBe(2);

      // Click on the first entry's header (not on a link).
      const firstEntry = entryEls[0];
      const header = firstEntry.querySelector("header");
      expect(firstEntry.dataset.read).toBe("0");

      // Click on the header element, which will bubble to the article
      header?.dispatchEvent(new ctx.window.MouseEvent("click", { bubbles: true }));
      await Promise.resolve(); // Let any async operations complete

      // Should be marked as read and POST to the read endpoint.
      expect(firstEntry.dataset.read).toBe("1");
      expect(String(fetchCalls[0]?.input)).toContain(`/entries/${firstEntry.dataset.entryId}/read`);

      // Click on the same entry again - should not create duplicate requests.
      const callCountAfterFirst = fetchCalls.length;
      header?.dispatchEvent(new ctx.window.MouseEvent("click", { bubbles: true }));
      expect(fetchCalls.length).toBe(callCountAfterFirst);
    } finally {
      ctx.restore();
    }
  });
  it("releases the scroll guard on scrollend where the browser supports it", async () => {
    const threeEntries = [
      ...entries,
      { ...entries[1], id: 23, guid: "third", url: "https://example.com/third", title: "Third entry", sort_key: 0 },
    ];
    const html = renderHome({ entries: threeEntries, feeds: [feed] });

    const callbacks: IntersectionObserverCallback[] = [];
    class CapturingObserver {
      constructor(cb: IntersectionObserverCallback) {
        callbacks.push(cb);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    }

    const ctx = mountHtmlDocument(html, {
      intersectionObserverImpl: CapturingObserver as any,
      // Pretend the browser supports scrollend.
      beforeScripts: (win) => {
        (win as any).onscrollend = null;
      },
    });
    try {
      const container = ctx.document.querySelector<HTMLElement>("section.entries")!;
      const entryEls = Array.from(ctx.document.querySelectorAll<HTMLElement>("article.entry"));
      const rect = (top: number, height: number) =>
        ({ top, bottom: top + height, height, left: 0, right: 0, width: 0, x: 0, y: top, toJSON() {} }) as DOMRect;
      container.getBoundingClientRect = () => rect(0, 600);
      entryEls.forEach((el, i) => {
        el.getBoundingClientRect = () => rect(i * 300, 300);
      });
      const highlightCallback = callbacks[1]!;

      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "j" }));
      expect(entryEls[1].classList.contains("current")).toBe(true);

      // A pause in scroll events longer than the fallback quiet period does not
      // release the guard while scrollend is available.
      container.dispatchEvent(new ctx.window.Event("scroll"));
      await new Promise((resolve) => setTimeout(resolve, 300));
      highlightCallback([], {} as IntersectionObserver);
      expect(entryEls[1].classList.contains("current")).toBe(true);

      // scrollend releases it immediately.
      container.dispatchEvent(new ctx.window.Event("scrollend"));
      highlightCallback([], {} as IntersectionObserver);
      expect(entryEls[0].classList.contains("current")).toBe(true);
    } finally {
      ctx.restore();
    }
  });

  it("keeps the keyboard target when the highlight observer fires mid-scroll", async () => {
    const threeEntries = [
      ...entries,
      { ...entries[1], id: 23, guid: "third", url: "https://example.com/third", title: "Third entry", sort_key: 0 },
    ];
    const html = renderHome({ entries: threeEntries, feeds: [feed] });

    const callbacks: IntersectionObserverCallback[] = [];
    class CapturingObserver {
      constructor(cb: IntersectionObserverCallback) {
        callbacks.push(cb);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    }

    const ctx = mountHtmlDocument(html, { intersectionObserverImpl: CapturingObserver as any });
    try {
      const container = ctx.document.querySelector<HTMLElement>("section.entries")!;
      const entryEls = Array.from(ctx.document.querySelectorAll<HTMLElement>("article.entry"));
      expect(entryEls.length).toBe(3);

      // Fake mid-scroll layout: the first entry is still the topmost one in view.
      const rect = (top: number, height: number) =>
        ({ top, bottom: top + height, height, left: 0, right: 0, width: 0, x: 0, y: top, toJSON() {} }) as DOMRect;
      container.getBoundingClientRect = () => rect(0, 600);
      entryEls.forEach((el, i) => {
        el.getBoundingClientRect = () => rect(i * 300, 300);
      });

      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "j" }));
      expect(entryEls[1].classList.contains("current")).toBe(true);

      // A long smooth scroll keeps emitting scroll events well past 300ms.
      const highlightCallback = callbacks[1]!;
      for (let t = 0; t < 8; t++) {
        await new Promise((resolve) => setTimeout(resolve, 60));
        container.dispatchEvent(new ctx.window.Event("scroll"));
      }
      highlightCallback([], {} as IntersectionObserver);

      // The observer must not have yanked the pointer back to entry 0.
      expect(entryEls[1].classList.contains("current")).toBe(true);
      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "j" }));
      expect(entryEls[2].classList.contains("current")).toBe(true);

      // Once scrolling settles, the observer tracks user scrolling again.
      await new Promise((resolve) => setTimeout(resolve, 400));
      highlightCallback([], {} as IntersectionObserver);
      expect(entryEls[0].classList.contains("current")).toBe(true);
    } finally {
      ctx.restore();
    }
  });
});
