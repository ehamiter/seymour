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

  it("toggles the shortcuts overlay with ? and Escape", () => {
    const html = renderHome({ entries, feeds: [feed] });
    const ctx = mountHtmlDocument(html);
    try {
      const overlay = ctx.document.querySelector<HTMLElement>("[data-shortcut-overlay]");
      expect(overlay?.hasAttribute("hidden")).toBe(true);

      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "?" }));
      expect(overlay?.hasAttribute("hidden")).toBe(false);

      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "Escape" }));
      expect(overlay?.hasAttribute("hidden")).toBe(true);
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

  it("toggles dark mode with the 'd' key and persists the choice", () => {
    const html = renderHome({ entries, feeds: [feed] });
    const ctx = mountHtmlDocument(html);
    try {
      const root = ctx.document.documentElement;

      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "d" }));
      const after = root.style.colorScheme;
      expect(after === "dark" || after === "light").toBe(true);
      expect(ctx.window.localStorage.getItem("seymour-mode")).toBe(after);

      // Toggling again flips to the opposite mode and updates storage.
      ctx.window.dispatchEvent(new ctx.window.KeyboardEvent("keydown", { key: "d" }));
      expect(root.style.colorScheme).not.toBe(after);
      expect(ctx.window.localStorage.getItem("seymour-mode")).toBe(root.style.colorScheme);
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
