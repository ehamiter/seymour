import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import "./test/setup";
import { __test__, fetchWithTimeout, parseRetryAfter } from "./feed-fetcher";
import { db, ensureFeed, findFeedById } from "./db";

const { fetchAndStore } = __test__;

const rssBody = `<?xml version="1.0"?>
<rss version="2.0">
  <channel>
    <title>Feed</title>
    <link>https://fetch.example.com</link>
    <item>
      <title>Post</title>
      <link>https://fetch.example.com/post</link>
      <description>Body</description>
    </item>
  </channel>
</rss>`;

const originalFetch = globalThis.fetch;

beforeEach(() => {
  db.exec("DELETE FROM entries; DELETE FROM feeds;");
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function getBackoffMs(feedId: number): number | null {
  const feed = findFeedById(feedId);
  if (!feed?.backoff_until) return null;
  return new Date(feed.backoff_until).getTime() - Date.now();
}

describe("parseRetryAfter", () => {
  it("parses seconds and HTTP date values", () => {
    expect(parseRetryAfter("120")).toBe(120000);
    const date = new Date(Date.now() + 60000).toUTCString();
    const delta = parseRetryAfter(date);
    expect(delta).toBeGreaterThan(0);
    expect(delta).toBeLessThanOrEqual(60000);
  });
});

describe("fetchAndStore", () => {
  it("stores responses and backs off when validators are missing", async () => {
    const feed = ensureFeed("https://fetch.example.com/rss");

    globalThis.fetch = (async () => {
      return new Response(rssBody, {
        status: 200,
        headers: {},
      });
    }) as any;

    await fetchAndStore(feed);

    const updated = findFeedById(feed.id)!;
    expect(updated.etag).toBeNull();
    expect(updated.last_modified).toBeNull();

    const backoffMs = getBackoffMs(feed.id);
    expect(backoffMs).not.toBeNull();
    expect(backoffMs!).toBeGreaterThan(80 * 60 * 1000);
    expect(backoffMs!).toBeLessThanOrEqual(100 * 60 * 1000);

    const count = db.prepare("SELECT COUNT(*) AS c FROM entries").get() as { c: number };
    expect(count.c).toBe(1);
  });

  it("honors conditional requests with 304 responses", async () => {
    const feed = ensureFeed("https://fetch.example.com/rss");
    db.prepare("UPDATE feeds SET etag = ?, last_modified = ? WHERE id = ?").run("old", "yesterday", feed.id);
    const hydrated = findFeedById(feed.id)!;

    let seenHeaders: Headers | null = null;
    globalThis.fetch = (async (_url, init?: RequestInit) => {
      seenHeaders = new Headers(init?.headers as HeadersInit | undefined);
      return new Response(null, { status: 304, headers: { ETag: "new" } });
    }) as any;

    await fetchAndStore(hydrated);
    expect(seenHeaders?.get("If-None-Match")).toBe("old");
    expect(seenHeaders?.get("If-Modified-Since")).toBe("yesterday");
    const updated = findFeedById(feed.id)!;
    expect(updated.etag).toBe("new");
    expect(updated.last_fetched_at).toBeTruthy();
    expect(updated.fetch_error).toBeNull();
    expect(updated.backoff_until).toBeNull();
  });

  it("backs off on 429 responses using Retry-After", async () => {
    const feed = ensureFeed("https://fetch.example.com/rss");

    globalThis.fetch = (async () => {
      return new Response("", { status: 429, headers: { "Retry-After": "120" } });
    }) as any;

    await fetchAndStore(feed);

    const updated = findFeedById(feed.id)!;
    expect(updated.fetch_error).toContain("HTTP 429");

    const backoffMs = getBackoffMs(feed.id);
    expect(backoffMs).not.toBeNull();
    expect(backoffMs!).toBeGreaterThan(100000);
    expect(backoffMs!).toBeLessThanOrEqual(140000);
  });

  it("records errors and applies error backoff for remote errors", async () => {
    const feed = ensureFeed("https://fetch.example.com/rss");

    globalThis.fetch = (async () => {
      throw new Error("HTTP 500 boom");
    }) as any;

    await fetchAndStore(feed);

    const updated = findFeedById(feed.id)!;
    expect(updated.fetch_error).toContain("boom");

    const backoffMs = getBackoffMs(feed.id);
    expect(backoffMs).not.toBeNull();
    expect(backoffMs!).toBeGreaterThan(50 * 60 * 1000);
    expect(backoffMs!).toBeLessThanOrEqual(70 * 60 * 1000);
  });

  it("applies shorter backoff for local/network errors", async () => {
    const feed = ensureFeed("https://fetch.example.com/rss");

    globalThis.fetch = (async () => {
      const err = new Error("fetch failed");
      err.name = "TypeError";
      throw err;
    }) as any;

    await fetchAndStore(feed);

    const updated = findFeedById(feed.id)!;
    expect(updated.fetch_error).toContain("Network/timeout error");

    const backoffMs = getBackoffMs(feed.id);
    expect(backoffMs).not.toBeNull();
    expect(backoffMs!).toBeGreaterThan(4 * 60 * 1000);
    expect(backoffMs!).toBeLessThanOrEqual(6 * 60 * 1000);
  });
});

describe("fetchWithTimeout", () => {
  it("rejects with a TimeoutError when the server is too slow", async () => {
    const server = Bun.serve({
      port: 0,
      fetch: () => new Promise<Response>((resolve) => setTimeout(() => resolve(new Response("late")), 1000)),
    });
    try {
      const err = await fetchWithTimeout(`http://localhost:${server.port}/`, {}, 50).catch((e) => e);
      expect(err).toBeInstanceOf(Error);
      expect((err as Error).name).toBe("TimeoutError");
    } finally {
      server.stop(true);
    }
  });

  it("returns the response when it arrives in time", async () => {
    const server = Bun.serve({ port: 0, fetch: () => new Response("ok") });
    try {
      const res = await fetchWithTimeout(`http://localhost:${server.port}/`, {}, 1000);
      expect(await res.text()).toBe("ok");
    } finally {
      server.stop(true);
    }
  });
});
