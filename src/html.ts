import type { EntryRow, FeedRow } from "./db";

type FeedWithCounts = FeedRow & { unread_count: number };
type EntryView = EntryRow & { feed_title: string | null; feed_url: string };

export function renderHome(params: {
  entries: EntryView[];
  feeds: FeedWithCounts[];
  flash?: string | null;
  selectedFeedId?: number;
  showAll?: boolean;
  showFavorites?: boolean;
}) {
  const { entries, feeds, flash, selectedFeedId, showAll = false, showFavorites = false } = params;
  const body = renderEntries(entries, showAll);
  const feedList = renderFeedList(feeds, selectedFeedId);
  const flashBox = flash ? `<div class="flash">${escapeHtml(flash)}</div>` : "";
  const selectedFeed =
    typeof selectedFeedId === "number" ? feeds.find((f) => f.id === selectedFeedId) ?? null : null;
  const viewLabel = showAll ? "All" : "Unread";
  const heading = showFavorites
    ? "Favorites"
    : selectedFeed && selectedFeedId
    ? `${viewLabel} — ${formatText(selectedFeed.title ?? selectedFeed.url)}`
    : viewLabel;

  return `
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <script>
      // Apply a saved light/dark override before first paint to avoid a flash.
      try {
        var savedMode = localStorage.getItem("seymour-mode");
        if (savedMode === "light" || savedMode === "dark") {
          document.querySelector('meta[name="color-scheme"]').content = savedMode;
        }
      } catch (e) {}
    </script>
    <link rel="icon" href="/favicon.ico" />
    <title>Seymour Reader</title>
    <style>
      /* The color-scheme <meta> holds the user's override ("light"/"dark") or
         "light dark" to follow the OS; map it onto the property so
         light-dark() and native UI follow it. */
      :root:has(> head > meta[name="color-scheme"][content="dark"]) {
        color-scheme: dark;
      }

      :root:has(> head > meta[name="color-scheme"][content="light"]) {
        color-scheme: light;
      }

      :root {
        color-scheme: light dark;
        
        /* Base color in OKLCH - can be customized */
        --base-hue: 240;
        --base-chroma: 0.12;
        --base-lightness: 0.50;
        
        /* Generate color palette from base using OKLCH for perceptual uniformity */
        --color-base: oklch(var(--base-lightness) var(--base-chroma) var(--base-hue));
        
        /* Relative color variations with slight hue/chroma shifts for more natural scales */
        --color-light: oklch(from var(--color-base) calc(l + 0.25) calc(c - 0.02) calc(h - 5));
        --color-lighter: oklch(from var(--color-base) calc(l + 0.35) calc(c - 0.04) calc(h - 8));
        --color-dark: oklch(from var(--color-base) calc(l - 0.15) calc(c + 0.02) calc(h + 3));
        --color-darker: oklch(from var(--color-base) calc(l - 0.25) calc(c + 0.03) calc(h + 5));
        
        /* Semantic color assignments using light-dark() for automatic theme switching */
        --bg: light-dark(
          oklch(0.97 0.01 var(--base-hue)),
          oklch(0.15 0.02 var(--base-hue))
        );
        --panel: light-dark(
          oklch(1.0 0 0),
          oklch(0.20 0.03 var(--base-hue))
        );
        --ink: light-dark(
          oklch(0.20 0.05 var(--base-hue)),
          oklch(0.95 0.02 var(--base-hue))
        );
        --muted: light-dark(
          oklch(0.50 0.03 var(--base-hue)),
          oklch(0.60 0.04 var(--base-hue))
        );
        --accent: var(--color-base);
        --accent-strong: var(--color-dark);
        --accent-light: var(--color-light);
        --border: light-dark(
          oklch(0.88 0.02 var(--base-hue)),
          oklch(0.30 0.03 var(--base-hue))
        );
        --shadow: light-dark(
          0 10px 40px oklch(0.20 0.05 var(--base-hue) / 0.08),
          0 10px 40px oklch(0.05 0.02 0 / 0.4)
        );
        
        font-family: "Atkinson Hyperlegible", "IBM Plex Sans", "Segoe UI", sans-serif;
        background-color: var(--bg);
        color: var(--ink);
      }
      
      /* Predefined themes - 12-bit rainbow palette from iamkate.com */
      /* #817 */ :root[data-theme="red"] {
        --base-hue: 350;
        --base-chroma: 0.08;
        --base-lightness: 0.42;
      }
      
      /* #a35 */ :root[data-theme="pink"] {
        --base-hue: 340;
        --base-chroma: 0.12;
        --base-lightness: 0.50;
      }
      
      /* #c66 */ :root[data-theme="coral"] {
        --base-hue: 15;
        --base-chroma: 0.14;
        --base-lightness: 0.58;
      }
      
      /* #e94 */ :root[data-theme="orange"] {
        --base-hue: 35;
        --base-chroma: 0.16;
        --base-lightness: 0.65;
      }
      
      /* #ed0 */ :root[data-theme="yellow"] {
        --base-hue: 85;
        --base-chroma: 0.18;
        --base-lightness: 0.75;
      }
      
      /* #9d5 */ :root[data-theme="lime"] {
        --base-hue: 120;
        --base-chroma: 0.14;
        --base-lightness: 0.68;
      }
      
      /* #4d8 */ :root[data-theme="green"] {
        --base-hue: 160;
        --base-chroma: 0.12;
        --base-lightness: 0.62;
      }
      
      /* #2cb */ :root[data-theme="teal"] {
        --base-hue: 180;
        --base-chroma: 0.13;
        --base-lightness: 0.60;
      }
      
      /* #0bc */ :root[data-theme="cyan"] {
        --base-hue: 195;
        --base-chroma: 0.14;
        --base-lightness: 0.62;
      }
      
      /* #09c */ :root[data-theme="azure"] {
        --base-hue: 220;
        --base-chroma: 0.14;
        --base-lightness: 0.55;
      }
      
      /* #36b */ :root[data-theme="blue"] {
        --base-hue: 250;
        --base-chroma: 0.13;
        --base-lightness: 0.48;
      }
      
      /* #639 */ :root[data-theme="purple"] {
        --base-hue: 290;
        --base-chroma: 0.11;
        --base-lightness: 0.46;
      }

      * { box-sizing: border-box; }
      html {
        height: 100%;
      }

      body {
        margin: 0;
        min-height: 100vh;
        height: 100vh;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        background: radial-gradient(240px at 20% 10%, rgba(35, 79, 158, 0.06), transparent),
                    radial-gradient(200px at 85% 20%, rgba(17, 58, 124, 0.05), transparent),
                    var(--bg);
        color: var(--ink);
      }

      header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        padding: 0.55rem 1.5rem;
        position: sticky;
        top: 0;
        background: light-dark(
          rgba(247, 247, 251, 0.98),
          oklch(0.18 0.025 var(--base-hue) / 0.98)
        );
        backdrop-filter: blur(6px);
        border-bottom: 1px solid var(--border);
        z-index: 20;
      }

      .header-actions {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 0.5rem;
        flex-shrink: 0;
      }

      .mode-toggle {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        cursor: pointer;
        user-select: none;
      }

      /* Switch inputs stay in the accessibility tree and focus order; the
         track/thumb spans draw them. */
      .switch-input {
        position: absolute;
        opacity: 0;
        width: 0;
        height: 0;
        margin: 0;
      }

      .mode-toggle-icon {
        color: var(--muted);
        font-size: 0.9rem;
        line-height: 1;
      }

      .mode-toggle-track {
        position: relative;
        width: 38px;
        height: 22px;
        background: var(--border);
        border-radius: 999px;
        border: 1px solid var(--border);
        transition: background 0.25s ease, border-color 0.25s ease;
      }

      .mode-toggle:has(input:checked) .mode-toggle-track {
        background: var(--accent);
        border-color: var(--accent-strong);
      }

      .mode-toggle-thumb {
        position: absolute;
        top: 2px;
        left: 2px;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #fff;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
        transition: transform 0.25s ease;
      }

      .mode-toggle:has(input:checked) .mode-toggle-thumb {
        transform: translateX(16px);
      }

      .mode-toggle:has(.switch-input:focus-visible) .mode-toggle-track,
      .zen-label:has(.switch-input:focus-visible) .zen-toggle-track {
        box-shadow: 0 0 0 2px var(--accent);
      }

      .brand {
        display: inline-flex;
        gap: 0.75rem;
        align-items: flex-start;
      }

      .brand img {
        width: 56px;
        height: 56px;
        object-fit: contain;
        border-radius: 8px;
        box-shadow: none;
        background: transparent;
        margin-top: -2px;
      }

      .brand-copy {
        display: grid;
        gap: 0.1rem;
        margin-top: 3px;
      }

      h1 {
        margin: 0;
        font-size: 1.2rem;
        letter-spacing: 0.01em;
      }

      .brand p {
        margin: 0.1rem 0 0;
      }

      .layout {
        display: grid;
        grid-template-columns: minmax(260px, 320px) minmax(0, 1fr);
        gap: 1rem;
        padding: 1rem 1.5rem 2rem;
        align-items: stretch;
        flex: 1;
        overflow: hidden;
        min-width: 0;
        min-height: 0;
      }

      section.feeds,
      section.entries {
        background: var(--panel);
        border: 1px solid var(--border);
        border-radius: 12px;
        box-shadow: var(--shadow);
        height: 100%;
        overflow: auto;
        align-content: start;
        min-width: 0;
        min-height: 0;
      }

      section.feeds {
        padding: 0.75rem;
        display: grid;
        gap: 0.5rem;
      }

      .feed-row {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 0.25rem 0.5rem;
        align-items: center;
        padding: 0.2rem 0.25rem;
        border-radius: 10px;
        min-width: 0;
        border: 1px solid transparent;
      }

      .feed-row strong {
        font-weight: 600;
      }

      .feed-row small {
        color: var(--muted);
        display: block;
      }

      .unread-pill {
        background: var(--accent);
        color: #fff;
        padding: 0.05rem 0.5rem;
        border-radius: 999px;
        font-size: 0.85rem;
        min-width: 2.5rem;
        text-align: center;
        transition: opacity 0.35s ease, transform 0.35s ease;
      }

      :root.zen-mode .unread-pill {
        opacity: 0;
        pointer-events: none;
        transform: scale(0.7);
      }

      .feed-error {
        color: light-dark(#b42318, #f87171);
        font-size: 0.85rem;
      }

      .feed-actions {
        display: inline-flex;
        gap: 0.35rem;
        align-items: center;
        justify-self: end;
      }

      .feed-row .stack {
        min-width: 0;
        overflow-wrap: anywhere;
      }

      .feed-main {
        display: grid;
        grid-template-columns: 1fr auto;
        align-items: center;
        gap: 0.35rem;
        text-decoration: none;
        color: inherit;
        padding: 0.35rem 0.4rem;
        border-radius: 8px;
        border: 1px solid transparent;
      }

      .feed-row:hover .feed-main {
        background: light-dark(#f6f8fd, oklch(0.26 0.03 var(--base-hue)));
      }

      .feed-row.active .feed-main {
        background: light-dark(#eef3ff, oklch(0.30 0.05 var(--base-hue)));
        border-color: var(--accent);
      }

      .feed-menu {
        position: relative;
      }

      .feed-menu summary {
        list-style: none;
        cursor: pointer;
        font-size: 1.2rem;
        line-height: 1;
        padding: 0.15rem 0.5rem;
        border-radius: 8px;
        border: 1px solid var(--border);
        background: var(--panel);
      }

      .feed-menu summary::-webkit-details-marker {
        display: none;
      }

      .feed-menu[open] summary {
        background: var(--panel);
        box-shadow: var(--shadow);
      }

      .feed-menu .menu-panel {
        position: absolute;
        right: 0;
        top: 120%;
        width: min(280px, 80vw);
        background: var(--panel);
        border: 1px solid var(--border);
        border-radius: 10px;
        box-shadow: var(--shadow);
        padding: 0.6rem;
        display: grid;
        gap: 0.4rem;
        z-index: 5;
      }

      .feed-menu label {
        display: grid;
        gap: 0.2rem;
        font-size: 0.85rem;
      }

      .feed-menu input[type="text"],
      .feed-menu input[type="url"] {
        padding: 0.35rem 0.5rem;
        border-radius: 6px;
        border: 1px solid var(--border);
      }

      .feed-menu .menu-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.5rem;
        align-items: center;
      }

      .feed-menu .menu-actions button {
        width: 100%;
      }

      .feed-menu .menu-actions .wide {
        grid-column: 1 / -1;
      }

      .file-button {
        position: relative;
        overflow: hidden;
        border: 1px solid var(--border);
        padding: 0.4rem 0.75rem;
        border-radius: 8px;
        cursor: pointer;
        background: var(--panel);
        font-weight: 600;
        color: var(--ink);
      }

      .file-button input[type="file"] {
        position: absolute;
        inset: 0;
        opacity: 0;
        cursor: pointer;
      }

      section.entries {
        padding: 0.5rem 0.5rem 1rem;
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 0.75rem;
        scroll-padding-top: 0;
      }

      .entries > .entries-header {
        grid-column: 1 / -1;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        margin: 0.25rem 0 0;
      }

      .entries > .entries-header h2 {
        margin: 0;
        font-size: 0.95rem;
        letter-spacing: 0.02em;
        text-transform: uppercase;
        color: var(--muted);
      }

      .view-toggle {
        display: flex;
        gap: 0.5rem;
        font-size: 0.85rem;
      }

      .view-toggle a {
        color: var(--muted);
        text-decoration: none;
        padding: 0.25rem 0.5rem;
        border-radius: 6px;
        transition: all 120ms ease;
      }

      .view-toggle a:hover {
        background: var(--border);
        color: var(--ink);
      }

      .view-toggle a.active {
        color: var(--accent-strong);
        font-weight: 600;
      }

      .entry {
        display: grid;
        grid-template-columns: subgrid;
        align-content: start;
        background: linear-gradient(145deg, var(--panel) 60%, color-mix(in srgb, var(--accent) 5%, var(--panel)));
        border: 1px solid var(--border);
        border-radius: 12px;
        padding: 0.85rem 1rem;
        gap: 0.35rem;
        outline: 0;
        position: relative;
        scroll-margin-top: 0;
        min-width: 0;
      }

      .entry:focus-visible,
      .entry.current {
        box-shadow: 0 0 0 2px var(--accent);
      }

      .entry[data-read="1"] {
        opacity: 0.6;
      }

      .entry[data-read="1"]:hover {
        opacity: 1;
      }

      .entry header {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 0.75rem;
        padding: 0.25rem 0;
        position: static;
        background: transparent;
        backdrop-filter: none;
        border-bottom: none;
        z-index: auto;
      }

      .entry .feed {
        color: var(--muted);
        font-size: 0.95rem;
      }

      .entry time {
        color: var(--muted);
        font-size: 0.85rem;
        text-align: right;
        white-space: nowrap;
      }

      .entry h3 {
        margin: 0;
        font-size: 1.05rem;
        letter-spacing: 0.01em;
        display: flex;
        align-items: baseline;
        gap: 0.4rem;
      }

      .entry h3 a {
        color: var(--ink);
        text-decoration: none;
      }

      .entry h3 a:hover {
        text-decoration: underline;
      }

      .star-badge {
        font-size: 0.9rem;
        cursor: pointer;
        color: var(--border);
        transition: color 120ms ease;
        flex-shrink: 0;
        line-height: 1.4;
        user-select: none;
      }

      .star-badge.starred {
        color: #f59e0b;
      }

      .entry.current .star-badge:not(.starred),
      .star-badge:hover {
        color: var(--muted);
      }

      .entry p {
        margin: 0;
        color: var(--muted);
        line-height: 1.4;
      }

      .summary {
        display: block;
        color: var(--muted);
        line-height: 1.5;
        overflow-wrap: anywhere;
        word-break: break-word;
        min-width: 0;
      }

      .summary > * + * {
        margin-top: 0.5rem;
      }

      .summary > :where(p, ul, ol, blockquote, pre, h1, h2, h3, h4, h5, h6) {
        margin: 0;
      }

      .summary p {
        margin: 0.75rem 0;
      }

      .summary a {
        color: var(--accent-strong);
      }

      .summary ul,
      .summary ol {
        margin: 0.75rem 0;
        padding-left: 1.2rem;
        display: grid;
        gap: 0.2rem;
      }

      .summary li {
        margin: 0;
      }

      .summary blockquote {
        border-left: 3px solid var(--border);
        margin: 0.75rem 0;
        padding-left: 0.75rem;
        color: var(--ink);
      }

      .summary pre {
        background: light-dark(#f4f6fb, oklch(0.24 0.03 var(--base-hue)));
        border: 1px solid var(--border);
        border-radius: 8px;
        margin: 0.75rem 0;
        padding: 0.6rem;
        overflow-x: auto;
        min-width: 0;
        max-width: 100%;
      }

      .summary code {
        background: light-dark(#f4f6fb, oklch(0.24 0.03 var(--base-hue)));
        border: 1px solid var(--border);
        border-radius: 4px;
        padding: 0.15rem 0.35rem;
      }

      .summary h1,
      .summary h2,
      .summary h3,
      .summary h4,
      .summary h5,
      .summary h6 {
        margin: 0.75rem 0;
      }

      .summary img {
        max-width: 100%;
        height: auto;
        display: block;
        margin: 0.75rem 0;
        border-radius: 8px;
        border: 1px solid var(--border);
        transition: filter 0.2s ease;
      }

      /* Dim feed images in dark mode so bright images aren't jarring. */
      /* Manual dark override. */
      :root:has(> head > meta[name="color-scheme"][content="dark"]) .summary img {
        filter: brightness(50%);
      }

      /* OS dark mode, unless a manual light override is set. */
      @media (prefers-color-scheme: dark) {
        :root:not(:has(> head > meta[name="color-scheme"][content="light"])) .summary img {
          filter: brightness(50%);
        }
      }

      .entry .actions {
        display: inline-flex;
        gap: 0.5rem;
        align-items: center;
      }

      button {
        border: 1px solid var(--border);
        background: var(--panel);
        color: var(--ink);
        border-radius: 8px;
        padding: 0.4rem 0.75rem;
        font-weight: 600;
        cursor: pointer;
        transition: transform 120ms ease, box-shadow 120ms ease, background 120ms ease;
      }

      button.primary {
        background: var(--accent);
        color: #fff;
        border-color: var(--accent-strong);
        box-shadow: 0 10px 30px rgba(35, 79, 158, 0.25);
      }

      button.danger {
        background: #fee9e7;
        color: #a01b14;
        border-color: #f4c7c2;
      }

      button:hover {
        transform: translateY(-1px);
      }

      form.inline {
        display: inline;
        margin: 0;
      }

      .flash {
        background: #fffbe6;
        color: #8a6d1f;
        padding: 0.6rem 0.8rem;
        border-radius: 8px;
        border: 1px solid #f1e5b9;
      }

      .stack {
        display: grid;
        gap: 0.35rem;
      }

      .text-input {
        min-width: 18rem;
        padding: 0.4rem 0.6rem;
        border-radius: 8px;
        border: 1px solid var(--border);
      }

      /* Native modal <dialog>s: the browser provides top layer, focus
         containment, inert background and Esc handling. */
      dialog.settings-panel,
      dialog.shortcut-panel,
      dialog.confirm-panel {
        background: var(--panel);
        color: var(--ink);
        border: 1px solid var(--border);
        border-radius: 12px;
        box-shadow: var(--shadow);
        padding: 1rem 1.25rem;
        overscroll-behavior: contain;
      }

      dialog.settings-panel::backdrop,
      dialog.shortcut-panel::backdrop,
      dialog.confirm-panel::backdrop {
        background: rgba(15, 23, 42, 0.38);
      }

      /* Only set display on the open state so it can't override the closed one. */
      dialog.settings-panel[open],
      dialog.shortcut-panel[open] {
        display: grid;
      }

      .dialog-title {
        margin: 0;
        font-size: 1rem;
        font-weight: 700;
        letter-spacing: normal;
      }

      .settings-panel {
        width: min(640px, 92vw);
        gap: 0.9rem;
      }

      .confirm-panel {
        width: min(420px, 90vw);
      }

      .confirm-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
      }

      .settings-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 0.5rem;
      }

      .settings-body {
        display: grid;
        gap: 0.75rem;
      }

      .settings-input-row {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 0.5rem;
        align-items: center;
      }

      .settings-footer {
        display: flex;
        justify-content: flex-end;
      }

      .muted {
        color: var(--muted);
      }
      
      .theme-selector {
        display: grid;
        grid-template-columns: repeat(6, 1fr);
        gap: 0.5rem;
      }
      
      .theme-btn {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.4rem;
        padding: 0.6rem;
        border: 2px solid var(--border);
        background: var(--panel);
        border-radius: 8px;
        cursor: pointer;
        transition: all 120ms ease;
        font-size: 0.85rem;
      }
      
      .theme-btn:hover {
        transform: translateY(-2px);
        border-color: var(--accent);
      }
      
      .theme-btn.active {
        border-color: var(--accent);
        background: light-dark(
          oklch(from var(--accent) calc(l + 0.40) calc(c * 0.3) h),
          oklch(from var(--accent) calc(l - 0.20) calc(c * 0.8) h)
        );
        box-shadow: 0 0 0 1px var(--accent);
      }
      
      .theme-swatch {
        width: 40px;
        height: 40px;
        border-radius: 8px;
        border: 1px solid var(--border);
        box-shadow: inset 0 1px 2px rgba(0,0,0,0.1);
      }
      
      .custom-color-row {
        display: flex;
        gap: 0.5rem;
        align-items: center;
      }
      
      .color-picker {
        width: 60px;
        height: 40px;
        border: 1px solid var(--border);
        border-radius: 8px;
        cursor: pointer;
        background: var(--panel);
      }

      kbd {
        background: light-dark(#f1f4fb, oklch(0.26 0.03 var(--base-hue)));
        border: 1px solid var(--border);
        border-radius: 6px;
        padding: 0.15rem 0.45rem;
        font-family: "SFMono-Regular", "Menlo", "Consolas", monospace;
        font-size: 0.95rem;
        box-shadow: inset 0 -1px 0 rgba(15, 23, 42, 0.08);
      }

      .shortcut-panel {
        width: min(520px, 90vw);
        gap: 0.8rem;
      }

      .shortcut-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
      }

      .shortcut-list {
        list-style: none;
        padding: 0;
        margin: 0;
        display: grid;
        gap: 0.45rem;
      }

      .shortcut-row {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 0.65rem;
        align-items: center;
      }

      .shortcut-keys {
        display: inline-flex;
        gap: 0.35rem;
        flex-wrap: wrap;
      }

      .shortcut-hint {
        margin: 0;
        color: var(--muted);
      }

      .zen-label {
        display: flex;
        gap: 0.75rem;
        align-items: flex-start;
        cursor: pointer;
        font-weight: 600;
        font-size: 0.95rem;
        user-select: none;
      }

      .zen-toggle-track {
        flex-shrink: 0;
        position: relative;
        width: 38px;
        height: 22px;
        background: var(--border);
        border-radius: 999px;
        border: 1px solid var(--border);
        transition: background 0.25s ease, border-color 0.25s ease;
        margin-top: 2px;
      }

      .zen-label:has(input:checked) .zen-toggle-track {
        background: var(--accent);
        border-color: var(--accent-strong);
      }

      .zen-toggle-thumb {
        position: absolute;
        top: 2px;
        left: 2px;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #fff;
        box-shadow: 0 1px 3px rgba(0,0,0,0.2);
        transition: transform 0.25s ease;
      }

      .zen-label:has(input:checked) .zen-toggle-thumb {
        transform: translateX(16px);
      }

      @media (max-width: 980px) {
        body {
          height: auto;
          overflow: auto;
        }
        header {
          align-items: flex-start;
          flex-direction: column;
          position: static;
        }
        .brand {
          width: 100%;
        }
        .settings-input-row {
          grid-template-columns: 1fr;
        }
        .layout {
          grid-template-columns: 1fr;
          padding: 1rem;
          height: auto;
          overflow: visible;
        }
        section.entries {
          grid-template-columns: 1fr;
          height: auto;
          overflow: visible;
        }
        section.feeds {
          height: auto;
          overflow: visible;
        }
      }
    </style>
  </head>
  <body>
    <header>
      <div class="brand">
        <img src="/seymour.png" alt="Seymour logo" loading="lazy" />
        <div class="brand-copy">
          <h1><a href="/" style="color: inherit; text-decoration: none;">Seymour Reader</a></h1>
          <p class="muted">Press <kbd>?</kbd> to see keyboard shortcuts.</p>
        </div>
      </div>
      <div class="header-actions">
        <label class="mode-toggle" title="Toggle light/dark mode">
          <span class="mode-toggle-icon" aria-hidden="true">☀</span>
          <span class="mode-toggle-track">
            <span class="mode-toggle-thumb"></span>
          </span>
          <span class="mode-toggle-icon" aria-hidden="true">☾</span>
          <input type="checkbox" switch class="switch-input" id="mode-toggle-input" aria-label="Dark mode" />
        </label>
        <button type="button" data-open-settings command="show-modal" commandfor="settings-dialog">Settings</button>
      </div>
    </header>
    <dialog class="settings-panel" id="settings-dialog" data-settings-dialog closedby="any" aria-labelledby="settings-title">
        <div class="settings-header">
          <div>
            <h1 class="dialog-title" id="settings-title">Settings</h1>
            <p class="muted" style="margin: 0.15rem 0 0;">Manage feeds, imports, and refreshes.</p>
          </div>
          <form method="dialog"><button aria-label="Close settings">Close</button></form>
        </div>
        <div class="settings-body">
          <div class="stack">
            <span><strong>Theme</strong></span>
            <div class="theme-selector">
              <button type="button" class="theme-btn" data-theme="red" aria-label="Red theme">
                <span class="theme-swatch" style="background: #817;"></span>
                <span>Red</span>
              </button>
              <button type="button" class="theme-btn" data-theme="pink" aria-label="Pink theme">
                <span class="theme-swatch" style="background: #a35;"></span>
                <span>Pink</span>
              </button>
              <button type="button" class="theme-btn" data-theme="coral" aria-label="Coral theme">
                <span class="theme-swatch" style="background: #c66;"></span>
                <span>Coral</span>
              </button>
              <button type="button" class="theme-btn" data-theme="orange" aria-label="Orange theme">
                <span class="theme-swatch" style="background: #e94;"></span>
                <span>Orange</span>
              </button>
              <button type="button" class="theme-btn" data-theme="yellow" aria-label="Yellow theme">
                <span class="theme-swatch" style="background: #ed0;"></span>
                <span>Yellow</span>
              </button>
              <button type="button" class="theme-btn" data-theme="lime" aria-label="Lime theme">
                <span class="theme-swatch" style="background: #9d5;"></span>
                <span>Lime</span>
              </button>
              <button type="button" class="theme-btn" data-theme="green" aria-label="Green theme">
                <span class="theme-swatch" style="background: #4d8;"></span>
                <span>Green</span>
              </button>
              <button type="button" class="theme-btn" data-theme="teal" aria-label="Teal theme">
                <span class="theme-swatch" style="background: #2cb;"></span>
                <span>Teal</span>
              </button>
              <button type="button" class="theme-btn" data-theme="cyan" aria-label="Cyan theme">
                <span class="theme-swatch" style="background: #0bc;"></span>
                <span>Cyan</span>
              </button>
              <button type="button" class="theme-btn" data-theme="azure" aria-label="Azure theme">
                <span class="theme-swatch" style="background: #09c;"></span>
                <span>Azure</span>
              </button>
              <button type="button" class="theme-btn" data-theme="blue" aria-label="Blue theme">
                <span class="theme-swatch" style="background: #36b;"></span>
                <span>Blue</span>
              </button>
              <button type="button" class="theme-btn" data-theme="purple" aria-label="Purple theme">
                <span class="theme-swatch" style="background: #639;"></span>
                <span>Purple</span>
              </button>
            </div>
            <div class="stack" style="margin-top: 0.5rem;">
              <span class="muted" style="font-size: 0.9rem;">Custom color</span>
              <div class="custom-color-row">
                <input type="color" id="custom-color-picker" class="color-picker" value="#234f9e" aria-label="Custom color" />
                <button type="button" id="apply-custom-color" class="primary">Apply custom</button>
              </div>
              <p class="muted" style="margin: 0; font-size: 0.85rem;">Pick a color to generate a custom theme.</p>
            </div>
          </div>
          <div class="stack">
            <span><strong>Reading</strong></span>
            <label class="zen-label">
              <span class="zen-toggle-track" id="zen-toggle-track">
                <span class="zen-toggle-thumb"></span>
              </span>
              <input type="checkbox" switch class="switch-input" id="zen-mode-toggle" />
              <span>
                Zen mode
                <span class="muted" style="display:block;font-size:0.85rem;font-weight:400;">Hide unread counts for a more tranquil reading experience.</span>
              </span>
            </label>
          </div>
          <form class="stack" method="post" action="/feeds" enctype="multipart/form-data">
            <div class="stack">
              <label class="stack">
                <span>Subscribe to a feed</span>
                <div class="settings-input-row">
                  <input type="url" name="url" class="text-input" placeholder="Add feed URL" aria-label="Feed URL" autofocus />
                  <button type="submit" class="primary">Subscribe</button>
                </div>
              </label>
              <div class="stack">
                <span>Import OPML</span>
                <label class="file-button">
                  Choose file
                  <input type="file" name="opml" accept=".opml,text/xml,application/xml" />
                </label>
                <p class="muted" style="margin: 0;">We will add any new feeds we find.</p>
              </div>
            </div>
          </form>
          <form class="settings-footer" method="post" action="/refresh">
            <button type="submit" title="Fetch all feeds">Refresh all</button>
          </form>
        </div>
    </dialog>
    <dialog class="shortcut-panel" id="shortcuts-dialog" data-shortcuts-dialog closedby="any" aria-labelledby="shortcuts-title">
        <div class="shortcut-header">
          <h1 class="dialog-title" id="shortcuts-title">Keyboard shortcuts</h1>
          <form method="dialog"><button aria-label="Close keyboard shortcuts">Close</button></form>
        </div>
        <p class="muted" style="margin: 0;">Quick commands to stay in flow.</p>
        <ul class="shortcut-list">
          <li class="shortcut-row">
            <span class="shortcut-keys"><kbd>j</kbd></span>
            <span>Next item</span>
          </li>
          <li class="shortcut-row">
            <span class="shortcut-keys"><kbd>k</kbd></span>
            <span>Previous item</span>
          </li>
          <li class="shortcut-row">
            <span class="shortcut-keys"><kbd>v</kbd></span>
            <span>Open current link in a new tab</span>
          </li>
          <li class="shortcut-row">
            <span class="shortcut-keys"><kbd>s</kbd></span>
            <span>Save current entry to favorites</span>
          </li>
          <li class="shortcut-row">
            <span class="shortcut-keys"><kbd>f</kbd></span>
            <span>Go to favorites</span>
          </li>
          <li class="shortcut-row">
            <span class="shortcut-keys"><kbd>m</kbd></span>
            <span>Mark current read</span>
          </li>
          <li class="shortcut-row">
            <span class="shortcut-keys"><kbd>shift</kbd><kbd>m</kbd></span>
            <span>Mark current and above read</span>
          </li>
          <li class="shortcut-row">
            <span class="shortcut-keys"><kbd>u</kbd></span>
            <span>Toggle unread/all view</span>
          </li>
          <li class="shortcut-row">
            <span class="shortcut-keys"><kbd>r</kbd></span>
            <span>Refresh all feeds</span>
          </li>
          <li class="shortcut-row">
            <span class="shortcut-keys"><kbd>a</kbd></span>
            <span>View all feeds</span>
          </li>
          <li class="shortcut-row">
            <span class="shortcut-keys"><kbd>z</kbd></span>
            <span>Toggle zen mode</span>
          </li>
          <li class="shortcut-row">
            <span class="shortcut-keys"><kbd>d</kbd></span>
            <span>Toggle dark mode</span>
          </li>
          <li class="shortcut-row">
            <span class="shortcut-keys"><kbd>?</kbd></span>
            <span>Toggle this shortcuts guide</span>
          </li>
        </ul>
        <p class="shortcut-hint">Press <kbd>Esc</kbd> or <kbd>?</kbd> to close.</p>
    </dialog>
    <dialog class="confirm-panel" data-confirm-dialog closedby="any" aria-labelledby="confirm-title">
      <form method="dialog" class="stack">
        <h1 class="dialog-title" id="confirm-title" data-confirm-message>Are you sure?</h1>
        <div class="confirm-actions">
          <button value="cancel" autofocus>Cancel</button>
          <button value="confirm" class="primary" data-confirm-accept>Confirm</button>
        </div>
      </form>
    </dialog>
    <div class="layout">
      <section class="feeds" aria-label="Feeds">
        <div class="stack">
          <div class="feed-row ${showFavorites ? "active" : ""}">
            <a class="feed-main" href="/?show=favorites">
              <div class="stack">
                <strong>★ Favorites</strong>
              </div>
            </a>
          </div>
          <div class="feed-row ${!selectedFeedId && !showFavorites ? "active" : ""}">
            <a class="feed-main" href="/">
              <div class="stack">
                <strong>All feeds</strong>
              </div>
              <span class="unread-pill" data-total-unread="true">${totalUnread(feeds)}</span>
            </a>
            <details class="feed-menu">
              <summary aria-label="All feeds options">…</summary>
              <div class="menu-panel">
                <div class="menu-actions">
                  <form class="inline wide" method="post" action="/entries/mark-all" data-confirm="Mark all entries as read?" data-confirm-label="Mark all read">
                    <button type="submit">Mark all read</button>
                  </form>
                </div>
              </div>
            </details>
          </div>
          ${feedList}
        </div>
        ${flashBox}
      </section>
      <section class="entries" aria-label="Entries">
        <div class="entries-header">
          <h2>${heading}</h2>
          ${!showFavorites ? `<div class="view-toggle">
            <a href="/?${selectedFeedId ? `feed=${selectedFeedId}&` : ""}show=unread" class="${!showAll ? "active" : ""}" data-view="unread">Unread</a>
            <span class="muted">|</span>
            <a href="/?${selectedFeedId ? `feed=${selectedFeedId}&` : ""}show=all" class="${showAll ? "active" : ""}" data-view="all">All</a>
          </div>` : ""}
        </div>
        ${entries.length === 0 ? `<p class="muted" style="grid-column:1 / -1; padding:0.5rem 0 1rem;">${showFavorites ? "No favorites yet. Press <kbd>s</kbd> on any entry to save it." : showAll ? "No entries yet." : "Inbox zero. Enjoy the silence."}</p>` : ""}
        ${body}
      </section>
    </div>
    <script>
      (() => {
        const entries = Array.from(document.querySelectorAll('[data-entry-id]'));
        const entriesContainer = document.querySelector("section.entries");
        let pointer = 0;

        const decodeHtmlEntities = (input) => {
          const named = {
            amp: "&",
            lt: "<",
            gt: ">",
            quot: '"',
            apos: "'",
            nbsp: " ",
          };
          return String(input || "").replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (_, ent) => {
            if (ent[0] === "#") {
              const isHex = ent[1]?.toLowerCase() === "x";
              const num = parseInt(ent.slice(isHex ? 2 : 1), isHex ? 16 : 10);
              if (!Number.isNaN(num)) {
                return String.fromCodePoint(num);
              }
              return _;
            }
            const lower = ent.toLowerCase();
            return named[lower] ?? _;
          });
        };

        // Only http(s) and same-origin relative links are allowed for entry links.
        const safeHref = (value) => {
          try {
            const url = new URL(String(value || ""), window.location.href);
            return url.protocol === "http:" || url.protocol === "https:" ? url.href : "#";
          } catch {
            return "#";
          }
        };

        const settingsDialog = document.querySelector("[data-settings-dialog]");
        const shortcutsDialog = document.querySelector("[data-shortcuts-dialog]");
        const openSettingsButton = document.querySelector("[data-open-settings]");

        const isDialog = (el) => typeof HTMLDialogElement !== "undefined" && el instanceof HTMLDialogElement;
        const shortcutsVisible = () => isDialog(shortcutsDialog) && shortcutsDialog.open;

        const toggleShortcuts = () => {
          if (!isDialog(shortcutsDialog)) return;
          if (shortcutsDialog.open) {
            shortcutsDialog.close();
          } else {
            shortcutsDialog.showModal();
          }
        };

        // The Settings button opens its dialog declaratively (command="show-modal").
        // Fallback for browsers without Invoker Commands.
        if (
          openSettingsButton instanceof HTMLElement &&
          isDialog(settingsDialog) &&
          !("command" in HTMLButtonElement.prototype)
        ) {
          openSettingsButton.addEventListener("click", () => settingsDialog.showModal());
        }

        // Light dismiss: closedby="any" handles it natively. Fallback for browsers
        // without closedby: close when both press and release land outside the box.
        if (typeof HTMLDialogElement !== "undefined" && !("closedBy" in HTMLDialogElement.prototype)) {
          const outside = (event, dialog) => {
            const r = dialog.getBoundingClientRect();
            return event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom;
          };
          for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
            let pressedOutside = false;
            dialog.addEventListener("pointerdown", (event) => {
              pressedOutside = outside(event, dialog);
            });
            dialog.addEventListener("pointerup", (event) => {
              if (pressedOutside && outside(event, dialog)) dialog.close();
            });
          }
        }

        // Forms marked data-confirm ask through a styled <dialog> instead of the
        // blocking window.confirm(). Cancel is autofocused as the safe action.
        const confirmDialog = document.querySelector("[data-confirm-dialog]");
        if (isDialog(confirmDialog)) {
          const confirmMessage = confirmDialog.querySelector("[data-confirm-message]");
          const confirmAccept = confirmDialog.querySelector("[data-confirm-accept]");
          let pendingForm = null;

          document.addEventListener("submit", (event) => {
            const form = event.target;
            if (!(form instanceof HTMLFormElement) || !form.hasAttribute("data-confirm")) return;
            event.preventDefault();
            pendingForm = form;
            if (confirmMessage) confirmMessage.textContent = form.dataset.confirm || "Are you sure?";
            if (confirmAccept) {
              confirmAccept.textContent = form.dataset.confirmLabel || "Confirm";
              confirmAccept.classList.toggle("danger", form.hasAttribute("data-confirm-danger"));
              confirmAccept.classList.toggle("primary", !form.hasAttribute("data-confirm-danger"));
            }
            confirmDialog.returnValue = "";
            confirmDialog.showModal();
          });

          confirmDialog.addEventListener("close", () => {
            const form = pendingForm;
            pendingForm = null;
            const accepted = confirmDialog.returnValue === "confirm";
            confirmDialog.returnValue = "";
            // form.submit() skips the submit event, so this doesn't re-prompt.
            if (accepted && form) form.submit();
          });
        }

        const opmlInput = document.querySelector('input[name="opml"]');
        if (opmlInput instanceof HTMLInputElement) {
          opmlInput.addEventListener("change", () => {
            if (opmlInput.files && opmlInput.files.length > 0) {
              if (opmlInput.form) opmlInput.form.submit();
            }
          });
        }

        // While a keyboard-initiated smooth scroll is in flight, the highlight
        // observer must not touch the pointer: mid-scroll it sees intermediate
        // entries and would overwrite the explicit navigation target. The guard
        // stays up until scrolling has actually settled rather than for a fixed
        // duration, because smooth scrolls of long entries or rapid repeated
        // presses outlast any fixed timeout.
        //
        // Where supported, the browser's scrollend event says exactly when the
        // scroll has come to rest. Elsewhere, fall back to "no scroll events
        // for a short quiet period".
        const supportsScrollEnd = "onscrollend" in window;
        const SCROLL_SETTLE_MS = 150;
        // With scrollend, the quiet-period timer is only a safety net in case
        // scrollend never arrives, so it can be much longer.
        const SCROLL_SAFETY_MS = 1000;
        const SCROLL_START_GRACE_MS = 250;
        let scrollingToEntry = false;
        let scrollSettleTimer = null;

        const clearScrollGuard = () => {
          if (scrollSettleTimer !== null) clearTimeout(scrollSettleTimer);
          scrollSettleTimer = null;
          scrollingToEntry = false;
        };

        const armScrollSettle = (ms) => {
          if (scrollSettleTimer !== null) clearTimeout(scrollSettleTimer);
          scrollSettleTimer = setTimeout(clearScrollGuard, ms);
        };

        const scrollSource = entriesContainer instanceof HTMLElement ? entriesContainer : window;
        scrollSource.addEventListener("scroll", () => {
          if (scrollingToEntry) armScrollSettle(supportsScrollEnd ? SCROLL_SAFETY_MS : SCROLL_SETTLE_MS);
        }, { passive: true });
        if (supportsScrollEnd) {
          scrollSource.addEventListener("scrollend", () => {
            if (scrollingToEntry) clearScrollGuard();
          });
        }

        const setCurrent = (idx) => {
          entries.forEach((el, i) => el.classList.toggle("current", i === idx));
          pointer = idx;
        };

        const focusEntry = (idx) => {
          const target = entries[idx];
          if (!target) return;
          scrollingToEntry = true;
          // Fallback in case no scroll happens (already in position).
          armScrollSettle(SCROLL_START_GRACE_MS);
          setCurrent(idx);
          target.focus({ preventScroll: true });
          if (entriesContainer instanceof HTMLElement) {
            // Scroll to an absolute position computed from the live scroll
            // offset. A relative scrollBy issued while a previous smooth scroll
            // is still animating can be applied to that animation's destination
            // instead of the current position, overshooting past entries.
            const rect = target.getBoundingClientRect();
            const containerRect = entriesContainer.getBoundingClientRect();
            const top = entriesContainer.scrollTop + rect.top - containerRect.top - 8;
            entriesContainer.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
          } else {
            target.scrollIntoView({ block: "start", behavior: "smooth" });
          }
        };

        const updateUnreadCounts = (feedId) => {
          // Update specific feed count
          const feedPill = document.querySelector(\`.unread-pill[data-feed-id="\${feedId}"]\`);
          if (feedPill) {
            const current = parseInt(feedPill.textContent || "0", 10);
            const updated = Math.max(0, current - 1);
            feedPill.textContent = String(updated);
          }
          
          // Update total count
          const totalPill = document.querySelector('.unread-pill[data-total-unread="true"]');
          if (totalPill) {
            const current = parseInt(totalPill.textContent || "0", 10);
            const updated = Math.max(0, current - 1);
            totalPill.textContent = String(updated);
          }
        };

        const toggleStar = (entry) => {
          if (!entry) return;
          const id = entry.dataset.entryId;
          const isStarred = entry.dataset.starred === "1";
          const newStarred = !isStarred;
          entry.dataset.starred = newStarred ? "1" : "0";
          const starBadge = entry.querySelector(".star-badge");
          if (starBadge) {
            starBadge.classList.toggle("starred", newStarred);
            starBadge.setAttribute("aria-label", newStarred ? "Starred" : "Not starred");
          }
          fetch(\`/entries/\${id}/star\`, {
            method: "POST",
            headers: { "Accept": "application/json" },
            keepalive: true,
          }).then(async (res) => {
            if (!res.ok) throw new Error("failed");
            const data = await res.json();
            entry.dataset.starred = data.starred ? "1" : "0";
            if (starBadge) {
              starBadge.classList.toggle("starred", data.starred);
              starBadge.setAttribute("aria-label", data.starred ? "Starred" : "Not starred");
            }
          }).catch(() => {
            entry.dataset.starred = isStarred ? "1" : "0";
            if (starBadge) {
              starBadge.classList.toggle("starred", isStarred);
              starBadge.setAttribute("aria-label", isStarred ? "Starred" : "Not starred");
            }
          });
        };

        const markRead = (entry, silent) => {
          if (!entry || entry.dataset.read === "1") return;
          entry.dataset.read = "1";
          const id = entry.dataset.entryId;
          const feedId = entry.dataset.feedId;
          
          updateUnreadCounts(feedId);
          
          fetch(\`/entries/\${id}/read\`, {
            method: "POST",
            headers: { "Accept": "application/json" },
            keepalive: true,
          }).catch(() => {
            if (!silent) {
              entry.dataset.read = "0";
              // Revert count changes on error
              const feedPill = document.querySelector(\`.unread-pill[data-feed-id="\${feedId}"]\`);
              if (feedPill) {
                const current = parseInt(feedPill.textContent || "0", 10);
                feedPill.textContent = String(current + 1);
              }
              const totalPill = document.querySelector('.unread-pill[data-total-unread="true"]');
              if (totalPill) {
                const current = parseInt(totalPill.textContent || "0", 10);
                totalPill.textContent = String(current + 1);
              }
            }
          });
        };

        const markAbove = (entry) => {
          if (!entry) return;
          const pivot = entry.dataset.sortKey;
          fetch("/entries/mark-above", {
            method: "POST",
            headers: { "Accept": "application/json", "Content-Type": "application/x-www-form-urlencoded" },
            body: "pivot=" + encodeURIComponent(pivot),
            keepalive: true,
          }).then(() => {
            // Count entries being marked per feed
            const feedCounts = new Map();
            let totalCount = 0;
            
            entries.forEach((el) => {
              if (Number(el.dataset.sortKey) >= Number(pivot) && el.dataset.read === "0") {
                el.dataset.read = "1";
                const feedId = el.dataset.feedId;
                feedCounts.set(feedId, (feedCounts.get(feedId) || 0) + 1);
                totalCount++;
              }
            });
            
            // Update feed counts
            feedCounts.forEach((count, feedId) => {
              const feedPill = document.querySelector(\`.unread-pill[data-feed-id="\${feedId}"]\`);
              if (feedPill) {
                const current = parseInt(feedPill.textContent || "0", 10);
                feedPill.textContent = String(Math.max(0, current - count));
              }
            });
            
            // Update total count
            const totalPill = document.querySelector('.unread-pill[data-total-unread="true"]');
            if (totalPill) {
              const current = parseInt(totalPill.textContent || "0", 10);
              totalPill.textContent = String(Math.max(0, current - totalCount));
            }
          }).catch(() => {});
        };

        const io = new IntersectionObserver((items) => {
          items.forEach((entry) => {
            const el = entry.target;
            if (entry.isIntersecting) return;
            const rect = el.getBoundingClientRect();
            if (rect.top < 0) {
              markRead(el, true);
            }
          });
        }, { threshold: 0, rootMargin: "-15% 0px -55% 0px" });

        entries.forEach((el) => io.observe(el));

        const highlightIO = new IntersectionObserver((items) => {
          if (scrollingToEntry) return;
          
          // Check all entries to find the topmost currently visible one
          // Note: items only contains entries that changed intersection state,
          // so we need to check the actual DOM for which entries are visible
          let topIdx = -1;
          for (let i = 0; i < entries.length; i++) {
            const entry = entries[i];
            if (!entry) continue;
            const rect = entry.getBoundingClientRect();
            if (!entriesContainer) continue;
            const containerRect = entriesContainer.getBoundingClientRect();
            
            // Check if entry is visibly intersecting the container
            const isVisible = rect.top < containerRect.bottom && rect.bottom > containerRect.top;
            const isHalfVisible = (rect.top + rect.height / 2) >= containerRect.top && 
                                  (rect.top + rect.height / 2) <= containerRect.bottom;
            
            if (isVisible && isHalfVisible) {
              topIdx = i;
              break; // Found the topmost visible entry
            }
          }
          
          // Only update if we found a visible entry different from current pointer
          if (topIdx !== -1 && topIdx !== pointer) {
            setCurrent(topIdx);
          }
        }, { root: entriesContainer, threshold: 0.5 });

        entries.forEach((el) => highlightIO.observe(el));

        if (entries.length > 0) {
          setCurrent(0);
        }

        entries.forEach((el, idx) => {
          el.addEventListener("click", (event) => {
            const target = event.target;
            // Don't mark as read if clicking on links or buttons
            if (!target) return;
            const tagName = target.tagName;
            if (tagName === "A" || tagName === "BUTTON") return;
            if (target.closest && target.closest("a, button, .star-badge")) return;
            setCurrent(idx);
            // Mark as read on click to handle the last entry (which can't be scrolled past)
            markRead(el, false);
          });

          const starBadge = el.querySelector(".star-badge");
          if (starBadge) {
            starBadge.addEventListener("click", (event) => {
              event.stopPropagation();
              setCurrent(idx);
              toggleStar(el);
            });
          }
        });

        // Infinite scroll: load more entries when user approaches the end
        let loading = false;
        const loadMoreEntries = async () => {
          if (loading || entries.length === 0) return;
          loading = true;
          
          const lastEntry = entries[entries.length - 1];
          if (!lastEntry) return;
          
          const url = new URL(window.location.href);
          const feedId = url.searchParams.get("feed");
          const showParam = url.searchParams.get("show");
          const showAll = showParam === "all";
          const showFavorites = showParam === "favorites";
          const beforeSortKey = lastEntry.dataset.sortKey;

          const queryParams = new URLSearchParams({
            before: beforeSortKey,
            ...(feedId ? { feed: feedId } : {}),
            ...(showFavorites ? { show: "favorites" } : showAll ? { show: "all" } : {}),
          });
          
          try {
            const response = await fetch(\`/entries?\${queryParams}\`);
            if (!response.ok) {
              loading = false;
              return;
            }
            
            const newEntries = await response.json();
            if (newEntries.length === 0) {
              loading = false;
              return;
            }
            
            // Render new entries as HTML articles
            const entriesSection = document.querySelector("section.entries");
            if (!entriesSection) {
              loading = false;
              return;
            }
            
            newEntries.forEach((entry) => {
              const article = document.createElement("article");
              article.className = "entry";
              article.tabIndex = -1;
              article.dataset.entryId = entry.id;
              article.dataset.feedId = entry.feed_id;
              article.dataset.sortKey = entry.sort_key;
              article.dataset.read = entry.unread ? "0" : "1";
              article.dataset.starred = entry.starred_at ? "1" : "0";

              const date = entry.published_at || entry.fetched_at;
              const dateStr = new Date(date).toLocaleDateString("default", {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              });

              const summaryPreview = entry.summary
                ? decodeHtmlEntities(entry.summary.replace(/<[^>]*>/g, " ")).replace(/\\s+/g, " ").trim().slice(0, 320)
                : "";

              // Build with DOM APIs (textContent / attributes) so feed-supplied
              // strings can never be interpreted as markup.
              const header = document.createElement("header");
              const feedLabel = document.createElement("span");
              feedLabel.className = "feed";
              feedLabel.textContent = decodeHtmlEntities(entry.feed_title || entry.feed_url || "");
              const time = document.createElement("time");
              time.dateTime = date || "";
              time.textContent = dateStr;
              header.append(feedLabel, time);

              const heading = document.createElement("h3");
              const starBadge = document.createElement("span");
              starBadge.className = entry.starred_at ? "star-badge starred" : "star-badge";
              starBadge.setAttribute("aria-label", entry.starred_at ? "Starred" : "Not starred");
              starBadge.textContent = "★";
              const link = document.createElement("a");
              link.href = safeHref(entry.url || entry.feed_url);
              link.target = "_blank";
              link.rel = "noreferrer";
              link.textContent = entry.title ? decodeHtmlEntities(entry.title) : "(untitled)";
              heading.append(starBadge, link);
              article.append(header, heading);

              if (summaryPreview) {
                const summary = document.createElement("div");
                summary.className = "summary";
                summary.dataset.raw = encodeURIComponent(entry.summary);
                summary.textContent = summaryPreview;
                article.append(summary);
              }

              entriesSection.appendChild(article);
              
              // Register click handler
              article.addEventListener("click", (event) => {
                const target = event.target;
                if (!target) return;
                const tagName = target.tagName;
                if (tagName === "A" || tagName === "BUTTON") return;
                if (target.closest && target.closest("a, button, .star-badge")) return;
                const idx = entries.length;
                setCurrent(idx);
                markRead(article, false);
              });

              const newStarBadge = article.querySelector(".star-badge");
              if (newStarBadge) {
                newStarBadge.addEventListener("click", (event) => {
                  event.stopPropagation();
                  setCurrent(entries.length);
                  toggleStar(article);
                });
              }
              
              // Observe new entry for auto-read
              io.observe(article);
              highlightIO.observe(article);
              
              entries.push(article);
            });
            if (typeof window.__hydrateSummaries === "function") {
              window.__hydrateSummaries();
            }
          } catch {
            // Silently fail if loading more entries doesn't work
          } finally {
            loading = false;
          }
        };
        
        // Check if we need to load more entries when user scrolls or navigates
        if (entriesContainer instanceof HTMLElement) {
          entriesContainer.addEventListener("scroll", () => {
            const scrollTop = entriesContainer.scrollTop;
            const scrollHeight = entriesContainer.scrollHeight;
            const clientHeight = entriesContainer.clientHeight;
            // Load when within 500px of the bottom
            if (scrollHeight - (scrollTop + clientHeight) < 500) {
              loadMoreEntries();
            }
          }, { passive: true });
        }

        window.addEventListener("keydown", (event) => {
          // Esc closes open dialogs natively; just keep shortcuts from firing
          // behind them (settings, confirmations, or any future dialog).
          if (document.querySelector("dialog[open]:not([data-shortcuts-dialog])")) return;

          if (shortcutsVisible()) {
            if (event.key === "?") {
              event.preventDefault();
              shortcutsDialog.close();
            }
            return;
          }

          const target = event.target;
          if (target && target.tagName && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

          if (event.key === "?") {
            event.preventDefault();
            toggleShortcuts();
          } else if (event.key === "j") {
            event.preventDefault();
            markRead(entries[pointer], true);
            const nextIdx = Math.min(entries.length - 1, pointer + 1);
            focusEntry(nextIdx);
            // Load more if we're at the end
            if (nextIdx === entries.length - 1) {
              loadMoreEntries();
            }
          } else if (event.key === "k") {
            event.preventDefault();
            focusEntry(Math.max(0, pointer - 1));
          } else if (event.key === "m") {
            event.preventDefault();
            markRead(entries[pointer], false);
          } else if (event.key === "M") {
            event.preventDefault();
            markAbove(entries[pointer]);
          } else if (event.key === "r") {
            event.preventDefault();
            const form = document.querySelector('form[action="/refresh"]');
            if (form) {
              const submit = typeof form.requestSubmit === "function"
                ? form.requestSubmit.bind(form)
                : form.submit.bind(form);
              submit();
            }
          } else if (event.key === "a") {
            event.preventDefault();
            window.location.href = "/";
          } else if (event.key === "u") {
            event.preventDefault();
            const url = new URL(window.location.href);
            const currentView = url.searchParams.get("show");
            if (currentView === "all") {
              url.searchParams.delete("show");
            } else {
              url.searchParams.set("show", "all");
            }
            window.location.href = url.toString();
          } else if (event.key === "v") {
            event.preventDefault();
            const entry = entries[pointer];
            if (!entry) return;
            const link = entry.querySelector("a");
            if (link instanceof HTMLAnchorElement && link.href) {
              window.open(link.href, "_blank", "noopener");
            }
          } else if (event.key === "z") {
            event.preventDefault();
            if (typeof window.__toggleZen === "function") window.__toggleZen();
          } else if (event.key === "d") {
            event.preventDefault();
            if (typeof window.__toggleMode === "function") window.__toggleMode();
          } else if (event.key === "s") {
            event.preventDefault();
            toggleStar(entries[pointer]);
          } else if (event.key === "f") {
            event.preventDefault();
            window.location.href = "/?show=favorites";
          }
        });

        // Theme management
        (() => {
          const applyTheme = (theme, customHue, customChroma, customLightness) => {
            const root = document.documentElement;
            if (theme === 'custom' && customHue !== null) {
              root.removeAttribute('data-theme');
              root.style.setProperty('--base-hue', customHue);
              root.style.setProperty('--base-chroma', customChroma);
              root.style.setProperty('--base-lightness', customLightness);
            } else if (theme) {
              root.setAttribute('data-theme', theme);
              root.style.removeProperty('--base-hue');
              root.style.removeProperty('--base-chroma');
              root.style.removeProperty('--base-lightness');
            }
          };

          const hexToOklch = (hex) => {
            // Convert hex to RGB
            const r = parseInt(hex.slice(1, 3), 16) / 255;
            const g = parseInt(hex.slice(3, 5), 16) / 255;
            const b = parseInt(hex.slice(5, 7), 16) / 255;
            
            // Convert RGB to HSL first (simpler and more reliable)
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const delta = max - min;
            
            let hslHue = 0;
            if (delta !== 0) {
              if (max === r) {
                hslHue = 60 * (((g - b) / delta) % 6);
              } else if (max === g) {
                hslHue = 60 * (((b - r) / delta) + 2);
              } else {
                hslHue = 60 * (((r - g) / delta) + 4);
              }
            }
            if (hslHue < 0) hslHue += 360;
            
            // Map HSL hue to approximate OKLCH hue
            // HSL and OKLCH hues don't align 1:1, so we need to remap
            const hueMap = [
              [0, 30],      // Red
              [60, 90],     // Yellow
              [120, 145],   // Green
              [180, 195],   // Cyan
              [240, 265],   // Blue
              [300, 330],   // Magenta
              [360, 390]    // Red (wrap)
            ];
            
            let oklchHue = hslHue;
            for (let i = 0; i < hueMap.length - 1; i++) {
              const [hslStart, oklchStart] = hueMap[i];
              const [hslEnd, oklchEnd] = hueMap[i + 1];
              if (hslHue >= hslStart && hslHue <= hslEnd) {
                const t = (hslHue - hslStart) / (hslEnd - hslStart);
                oklchHue = oklchStart + t * (oklchEnd - oklchStart);
                break;
              }
            }
            if (oklchHue >= 360) oklchHue -= 360;
            
            // Lightness (approximate from HSL lightness)
            const lightness = (max + min) / 2;
            
            // Chroma (approximate from HSL saturation)
            const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
            const chroma = saturation * 0.15; // Scale saturation to reasonable chroma range
            
            return {
              hue: oklchHue.toFixed(0),
              chroma: Math.max(0.06, Math.min(0.18, chroma)).toFixed(2),
              lightness: Math.max(0.40, Math.min(0.60, lightness)).toFixed(2)
            };
          };

          // Load saved theme
          try {
            const saved = localStorage.getItem('seymour-theme');
            if (saved) {
              const data = JSON.parse(saved);
              applyTheme(data.theme, data.customHue, data.customChroma, data.customLightness);
              
              // Update active state for theme buttons
              document.querySelectorAll('.theme-btn').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.theme === data.theme);
              });
              
              // Update color picker if custom
              if (data.theme === 'custom' && data.customColor) {
                const picker = document.getElementById('custom-color-picker');
                if (picker instanceof HTMLInputElement) {
                  picker.value = data.customColor;
                }
              }
            }
          } catch (e) {
            // Ignore localStorage errors
          }

          // Theme button handlers
          document.querySelectorAll('.theme-btn').forEach(btn => {
            btn.addEventListener('click', () => {
              const theme = btn.dataset.theme;
              if (!theme) return;
              
              applyTheme(theme, null, null, null);
              
              document.querySelectorAll('.theme-btn').forEach(b => {
                b.classList.toggle('active', b === btn);
              });
              
              try {
                localStorage.setItem('seymour-theme', JSON.stringify({ theme }));
              } catch (e) {
                // Ignore localStorage errors
              }
            });
          });

          // Custom color handler
          const customColorBtn = document.getElementById('apply-custom-color');
          const customColorPicker = document.getElementById('custom-color-picker');
          
          if (customColorBtn && customColorPicker instanceof HTMLInputElement) {
            customColorBtn.addEventListener('click', () => {
              const hex = customColorPicker.value;
              const oklch = hexToOklch(hex);
              
              applyTheme('custom', oklch.hue, oklch.chroma, oklch.lightness);
              
              document.querySelectorAll('.theme-btn').forEach(btn => {
                btn.classList.remove('active');
              });
              
              try {
                localStorage.setItem('seymour-theme', JSON.stringify({
                  theme: 'custom',
                  customHue: oklch.hue,
                  customChroma: oklch.chroma,
                  customLightness: oklch.lightness,
                  customColor: hex
                }));
              } catch (e) {
                // Ignore localStorage errors
              }
            });
          }
        })();

        // <input switch> exposes switch semantics natively where supported;
        // elsewhere set the role ourselves (the visuals are custom either way).
        if (!("switch" in HTMLInputElement.prototype)) {
          for (const el of document.querySelectorAll("input[type=checkbox][switch]")) {
            el.setAttribute("role", "switch");
          }
        }

        // Light/dark mode toggle. Two visible states: follow the OS, or the
        // opposite of the OS. Flipping back to what the OS shows clears the
        // override instead of pinning it, so the page follows the OS again.
        (() => {
          const input = document.getElementById("mode-toggle-input");
          const meta = document.querySelector('meta[name="color-scheme"]');
          if (!(input instanceof HTMLInputElement) || !meta) return;

          const STORAGE_KEY = "seymour-mode";
          const prefersDark =
            typeof window.matchMedia === "function"
              ? window.matchMedia("(prefers-color-scheme: dark)")
              : { matches: false, addEventListener() {} };

          const systemMode = () => (prefersDark.matches ? "dark" : "light");

          const getSavedMode = () => {
            try {
              const mode = localStorage.getItem(STORAGE_KEY);
              return mode === "light" || mode === "dark" ? mode : null;
            } catch (e) {
              return null;
            }
          };

          const render = (saved) => {
            meta.setAttribute("content", saved ?? "light dark");
            input.checked = (saved ?? systemMode()) === "dark";
          };

          render(getSavedMode());

          input.addEventListener("change", () => {
            const target = input.checked ? "dark" : "light";
            const saved = target === systemMode() ? null : target;
            // Apply even if storage is unavailable; persistence is best-effort.
            render(saved);
            try {
              if (saved) {
                localStorage.setItem(STORAGE_KEY, saved);
              } else {
                localStorage.removeItem(STORAGE_KEY);
              }
            } catch (e) {
              // Ignore localStorage errors
            }
          });

          // A stored override is kept even if the OS later matches it; the
          // switch just tracks whatever is rendered.
          prefersDark.addEventListener("change", () => render(getSavedMode()));

          // Stay in sync with other tabs.
          window.addEventListener("storage", (event) => {
            if (event.key === STORAGE_KEY || event.key === null) render(getSavedMode());
          });

          // Allow toggling via keyboard shortcut by flipping the switch.
          window.__toggleMode = () => {
            input.checked = !input.checked;
            input.dispatchEvent(new Event("change"));
          };
        })();

        // Zen mode: hide unread counts for a more tranquil reading experience.
        (() => {
          const zenToggle = document.getElementById("zen-mode-toggle");

          const applyZen = (enabled) => {
            document.documentElement.classList.toggle("zen-mode", enabled);
            if (zenToggle instanceof HTMLInputElement) zenToggle.checked = enabled;
          };

          window.__toggleZen = () => {
            const next = !document.documentElement.classList.contains("zen-mode");
            applyZen(next);
            try { localStorage.setItem("seymour-zen", next ? "1" : "0"); } catch {}
          };

          try {
            if (localStorage.getItem("seymour-zen") === "1") applyZen(true);
          } catch {}

          if (zenToggle instanceof HTMLInputElement) {
            zenToggle.addEventListener("change", () => {
              const enabled = zenToggle.checked;
              applyZen(enabled);
              try { localStorage.setItem("seymour-zen", enabled ? "1" : "0"); } catch {}
            });
          }
        })();

        // Lightweight sanitizer for entry summaries to keep the DOM safe.
        (() => {
          const allowedTags = new Set([
            "P",
            "A",
            "UL",
            "OL",
            "LI",
            "EM",
            "STRONG",
            "CODE",
            "PRE",
            "BLOCKQUOTE",
            "BR",
            "B",
            "I",
            "IMG",
            "H1",
            "H2",
            "H3",
            "H4",
            "H5",
            "H6",
          ]);
          const allowedAttrs = {
            A: new Set(["href", "title"]),
            IMG: new Set(["src", "title", "alt", "width", "height"]),
          };

          const isSafeUrl = (value) => {
            const lowered = value.trim().toLowerCase();
            return !(lowered.startsWith("javascript:") || lowered.startsWith("data:text/html"));
          };

          const wrapStyleAsPre = (el) => {
            const text = (el.textContent || "").trim();
            const pre = document.createElement("pre");
            const code = document.createElement("code");
            code.textContent = text;
            pre.appendChild(code);
            el.replaceWith(pre);
          };

          const unwrap = (el) => {
            const frag = document.createDocumentFragment();
            while (el.firstChild) frag.appendChild(el.firstChild);
            el.replaceWith(frag);
          };

          const isIgnorableText = (node) =>
            node?.nodeType === Node.TEXT_NODE && !(node.textContent || "").trim();

          const findSibling = (node, direction) => {
            let current = node;
            while (current) {
              current = direction === "prev" ? current.previousSibling : current.nextSibling;
              if (!current) return null;
              if (!isIgnorableText(current)) return current;
            }
            return null;
          };

          const isInlineAnchorBreak = (el) => {
            const prev = findSibling(el, "prev");
            const next = findSibling(el, "next");
            const prevIsBreak = prev?.nodeType === Node.ELEMENT_NODE && prev.tagName === "BR";
            const nextIsBreak = next?.nodeType === Node.ELEMENT_NODE && next.tagName === "BR";
            if (prevIsBreak || nextIsBreak) return false;
            const prevIsAnchor = prev?.nodeType === Node.ELEMENT_NODE && prev.tagName === "A";
            const nextIsAnchor = next?.nodeType === Node.ELEMENT_NODE && next.tagName === "A";
            return prevIsAnchor || nextIsAnchor;
          };

          const cleanse = (node) => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              const el = node;
              if (el.tagName === "STYLE") {
                wrapStyleAsPre(el);
                return;
              }
              if (el.tagName === "BR") {
                if (!el.closest("PRE") && isInlineAnchorBreak(el)) {
                  el.replaceWith(document.createTextNode(" "));
                }
                return;
              }
              if (!allowedTags.has(el.tagName)) {
                const children = Array.from(el.childNodes);
                unwrap(el);
                children.forEach((child) => cleanse(child));
              } else {
                for (const attr of Array.from(el.attributes)) {
                  if (attr.name.startsWith("on")) {
                    el.removeAttribute(attr.name);
                    continue;
                  }
                  const allowed = allowedAttrs[el.tagName];
                  if (!allowed || !allowed.has(attr.name)) {
                    el.removeAttribute(attr.name);
                  }
                }
                if (el.tagName === "A" && el.hasAttribute("href")) {
                  const href = el.getAttribute("href");
                  if (!href || !isSafeUrl(href)) {
                    el.removeAttribute("href");
                  } else {
                    el.setAttribute("rel", "noreferrer");
                    el.setAttribute("target", "_blank");
                  }
                }
                if (el.tagName === "IMG" && el.hasAttribute("src")) {
                  const src = el.getAttribute("src") || "";
                  const safeImg = new RegExp("^https?://", "i");
                  if (!src || !safeImg.test(src)) {
                    el.removeAttribute("src");
                  } else {
                    el.setAttribute("loading", "lazy");
                    el.removeAttribute("width");
                    el.removeAttribute("height");
                  }
                }
              }
            }
            for (const child of Array.from(node.childNodes)) {
              cleanse(child);
            }
          };

          const formatPlainText = (html) => {
            if (!html.includes("\\n")) {
              return html ? "<p>" + html + "</p>" : "";
            }

            const rawLines = html
              .split(/\\n+/)
              .map((line) => line.trim())
              .filter(Boolean);

            if (rawLines.length === 0) return "";

            const lines = [];
            for (let i = 0; i < rawLines.length; i += 1) {
              const line = rawLines[i];
              if (/^\\d+[.)]$/.test(line) && i + 1 < rawLines.length) {
                lines.push(line + " " + rawLines[i + 1]);
                i += 1;
                continue;
              }
              lines.push(line);
            }

            const bulletPattern = /^[-*•]\\s+/;
            const numberPattern = /^\\d+[.)]\\s+/;
            const blocks = [];

            for (let i = 0; i < lines.length; ) {
              const line = lines[i];
              if (bulletPattern.test(line)) {
                const items = [];
                while (i < lines.length && bulletPattern.test(lines[i])) {
                  items.push(lines[i].replace(bulletPattern, "").trim());
                  i += 1;
                }
                blocks.push("<ul>" + items.map((item) => "<li>" + item + "</li>").join("") + "</ul>");
                continue;
              }
              if (numberPattern.test(line)) {
                const items = [];
                while (i < lines.length && numberPattern.test(lines[i])) {
                  items.push(lines[i].replace(numberPattern, "").trim());
                  i += 1;
                }
                blocks.push("<ol>" + items.map((item) => "<li>" + item + "</li>").join("") + "</ol>");
                continue;
              }
              blocks.push("<p>" + line + "</p>");
              i += 1;
            }

            return blocks.join("");
          };

      // Parse into an inert document: nothing loads or runs (no image fetches,
      // no tracking pixels, no event handlers) until cleanse() has finished.
      const inertDoc = document.implementation.createHTMLDocument("");
      const sanitize = (html) => {
        const container = inertDoc.createElement("div");
        container.innerHTML = html || "";
        for (const child of Array.from(container.childNodes)) {
          cleanse(child);
        }
        let cleaned = container.innerHTML || "";
        if (cleaned.includes("<")) return cleaned;
        // If HTML entities were decoded into text nodes only, stitch textContent.
        if (!cleaned && container.textContent) {
          cleaned = container.textContent;
        }
        return formatPlainText(cleaned);
      };

          // Second layer: where the Sanitizer API exists, let setHTML() enforce the
          // same allowlist on insertion. Elsewhere the cleanse() output is used as is.
          const sanitizerConfig = {
            elements: [...allowedTags].map((tag) => tag.toLowerCase()),
            attributes: ["href", "title", "src", "alt", "rel", "target", "loading"],
          };
          const insertSanitized = (el, html) => {
            if (typeof el.setHTML === "function") {
              el.setHTML(html, { sanitizer: sanitizerConfig });
            } else {
              el.innerHTML = html;
            }
          };

          // Defer until DOM ready to ensure summaries exist
          const hydrateSummaries = () => {
            document.querySelectorAll(".summary[data-raw]").forEach((el) => {
              try {
                const raw = el.dataset.raw || "";
                if (!raw) return;
                let decoded = "";
                try {
                  decoded = decodeURIComponent(raw);
                } catch {
                  decoded = raw;
                }
                const html = (() => {
                  const text = String(decoded || "");
                  if (text.includes("<")) return text;
                  if (/&(?:lt|gt|#x?0*3c|#x?0*3e);/i.test(text)) return decodeHtmlEntities(text);
                  return text;
                })();
                const rendered = sanitize(html);
                if (rendered) {
                  insertSanitized(el, rendered);
                }
              } catch {
                // Leave the existing preview content in place.
              }
            });
          };

          if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", hydrateSummaries, { once: true });
          } else {
            hydrateSummaries();
          }

          // Expose for infinite-scroll entries loaded after DOM ready
          window.__hydrateSummaries = hydrateSummaries;
        })();
      })();
    </script>
  </body>
</html>
`;
}

function renderEntries(entries: EntryView[], showAll: boolean) {
  return entries
    .map((entry) => {
      const date = entry.published_at ?? entry.fetched_at;
      const displayDate = formatDate(date);
      const summary = entry.summary ?? "";
      const rawSummary = encodeURIComponent(summary);
      const title = formatText(entry.title ?? "(untitled)");

      // Don't server-render raw HTML summaries: feeds sometimes contain malformed/truncated markup
      // (e.g. unclosed <pre>) which can break the entire page when parsed as part of the document.
      // Client-side hydration parses/sanitizes in a fragment context, which is resilient to this.
      const summaryPreview = summary
        ? escapeHtml(stripHtml(decodeHtmlEntities(summary)).replace(/\s+/g, " ").trim()).slice(0, 320)
        : "";

          return `
      <article class="entry" tabindex="-1" data-entry-id="${entry.id}" data-feed-id="${entry.feed_id}" data-sort-key="${entry.sort_key}" data-read="${entry.unread ? "0" : "1"}" data-starred="${entry.starred_at ? "1" : "0"}">
        <header>
          <span class="feed">${escapeHtml(entry.feed_title ?? entry.feed_url)}</span>
          <time datetime="${escapeHtml(date ?? "")}">${displayDate}</time>
        </header>
        <h3><span class="star-badge${entry.starred_at ? " starred" : ""}" aria-label="${entry.starred_at ? "Starred" : "Not starred"}">★</span><a href="${escapeAttr(safeHref(entry.url ?? entry.feed_url))}" target="_blank" rel="noreferrer">${title}</a></h3>
        ${summary ? `<div class="summary" data-raw="${escapeAttr(rawSummary)}">${summaryPreview}</div>` : ""}
      </article>
    `;
    })
    .join("");
}

function renderFeedList(feeds: FeedWithCounts[], selectedFeedId?: number) {
  return feeds
    .map(
      (feed) => {
        const active = selectedFeedId === feed.id;
        return `
          <div class="feed-row ${active ? "active" : ""}">
            <a class="feed-main" href="/?feed=${feed.id}">
              <div class="stack">
                <strong>${formatText(feed.title ?? feed.url)}</strong>
                ${feed.fetch_error ? `<span class="feed-error">${escapeHtml(feed.fetch_error)}</span>` : ""}
              </div>
              <span class="unread-pill" data-feed-id="${feed.id}">${feed.unread_count}</span>
            </a>
            <details class="feed-menu">
              <summary aria-label="Feed options">…</summary>
              <div class="menu-panel">
                <form id="feed-update-${feed.id}" class="stack" method="post" action="/feeds/${feed.id}/update">
                  <label>
                    Title
                    <input type="text" name="title" value="${escapeAttr(feed.title ?? "")}" placeholder="Feed title" />
                  </label>
                  <label>
                    URL
                    <input type="url" name="url" value="${escapeAttr(feed.url)}" required />
                  </label>
                </form>
                <div class="menu-actions">
                  <form class="inline wide" method="post" action="/feeds/${feed.id}/mark-read" data-confirm="Mark all entries from this subscription as read?" data-confirm-label="Mark all read">
                    <button type="submit">Mark all read</button>
                  </form>
                  <button type="submit" class="primary" form="feed-update-${feed.id}">Save</button>
                  <form class="inline" method="post" action="/feeds/${feed.id}/delete" data-confirm="Remove this subscription?" data-confirm-label="Remove" data-confirm-danger>
                    <button type="submit" class="danger">Delete</button>
                  </form>
                </div>
              </div>
            </details>
          </div>
        `;
      },
    )
    .join("");
}

function formatDate(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("default", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function totalUnread(feeds: FeedWithCounts[]) {
  return feeds.reduce((sum, f) => sum + (f.unread_count ?? 0), 0);
}

function escapeHtml(input: string) {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(input: string) {
  return escapeHtml(input).replace(/`/g, "&#96;");
}

// Entry links come from untrusted feeds: only allow absolute http(s) URLs.
export function safeHref(input: string | null | undefined): string {
  try {
    const value = String(input ?? "").trim();
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:" ? value : "#";
  } catch {
    return "#";
  }
}

function formatText(input: string | null | undefined) {
  return escapeHtml(decodeHtmlEntities(input ?? ""));
}

function stripHtml(input: string) {
  return input.replace(/<[^>]*>/g, " ");
}

function decodeHtmlEntities(input: string) {
  const named: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
  };
  return input.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (_, ent: string) => {
    if (ent[0] === "#") {
      const isHex = ent[1]?.toLowerCase() === "x";
      const num = parseInt(ent.slice(isHex ? 2 : 1), isHex ? 16 : 10);
      if (!Number.isNaN(num)) {
        return String.fromCodePoint(num);
      }
      return _;
    }
    const lower = ent.toLowerCase();
    return named[lower] ?? _;
  });
}

export function sanitizeSummaryHtml(html: string) {
  if (!html) return "";
  // Avoid decoding `&lt;`/`&gt;` inside already-HTML summaries (e.g. syntax-highlighted code),
  // which can turn escaped tags into real tags and break the page layout.
  let cleaned = html;
  if (!cleaned.includes("<") && /&(?:lt|gt|#x?0*3c|#x?0*3e);/i.test(cleaned)) {
    cleaned = decodeHtmlEntities(cleaned);
  }
  cleaned = cleaned.replace(/<\s*head[^>]*>[\s\S]*?<\/\s*head\s*>/gi, "");
  cleaned = cleaned.replace(/<\s*title[^>]*>[\s\S]*?<\/\s*title\s*>/gi, "");
  cleaned = cleaned.replace(/<\s*(base|meta|link)\b[^>]*\/?>/gi, "");
  cleaned = cleaned.replace(/<\/?\s*(html|body)\b[^>]*>/gi, "");
  cleaned = cleaned.replace(/<\s*(script|style)[^>]*>[\s\S]*?<\/\s*\1>/gi, "");
  cleaned = cleaned.replace(/<\s*(iframe|object|embed|form)[^>]*>[\s\S]*?<\/\s*\1>/gi, "");
  cleaned = cleaned.replace(/\son\w+\s*=\s*(['"])[\s\S]*?\1/gi, "");
  cleaned = cleaned.replace(/(href|src)\s*=\s*(['"])\s*javascript:[^'"]*\2/gi, '$1="#"');
  cleaned = cleaned.replace(/<img([^>]+)>/gi, (_match, attrs) => {
    const safeAttrs = attrs
      .replace(/\s*(on\w+|style)\s*=\s*(['"])[\s\S]*?\2/gi, "")
      .replace(/\s*src\s*=\s*(['"])\s*javascript:[^'"]*\1/gi, ' src="#"');
    return `<img${safeAttrs}>`;
  });
  cleaned = cleaned.replace(/<a(\s[^>]*?)?>/gi, (match, attrs = "") => {
    const hasTarget = /\starget\s*=/i.test(attrs);
    const hasRel = /\srel\s*=/i.test(attrs);
    let updatedAttrs = attrs;
    if (!hasTarget) updatedAttrs += ' target="_blank"';
    if (hasRel) {
      updatedAttrs = updatedAttrs.replace(/rel\s*=\s*(['"])(.*?)\1/i, (_m, quote, value) => {
        const tokens = new Set(
          String(value)
            .split(/\s+/)
            .filter(Boolean),
        );
        tokens.add("noreferrer");
        tokens.add("noopener");
        return `rel="${Array.from(tokens).join(" ")}"`;
      });
    } else {
      updatedAttrs += ' rel="noreferrer noopener"';
    }
    return `<a${updatedAttrs}>`;
  });
  return cleaned;
}
