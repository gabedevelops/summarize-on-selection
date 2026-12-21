// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vova Orig

export const OVERLAY_CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
.sos-root {
  --bg: #ffffff; --fg: #1f1f24; --muted: #6b6f76; --border: rgba(0,0,0,.12);
  --chip: rgba(0,0,0,.06); --accent: #6e2424; --err-bg: #fdecea; --err-fg: #b00020;
  --shadow: 0 8px 30px rgba(0,0,0,.18);
  font: 14px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
  color: var(--fg);
}
.sos-root[data-theme="dark"] {
  --bg: #202124; --fg: #e8eaed; --muted: #9aa0a6; --border: rgba(255,255,255,.14);
  --chip: rgba(255,255,255,.12); --accent: #c98989; --err-bg: #4a2020; --err-fg: #f28b82;
  --shadow: 0 8px 30px rgba(0,0,0,.5);
}
.sos-card {
  position: relative;
  width: min(460px, calc(100vw - 24px));
  max-height: min(72vh, 680px);
  display: flex; flex-direction: column;
  background: var(--bg); color: var(--fg);
  border: 1px solid var(--border); border-radius: 12px;
  box-shadow: var(--shadow); overflow: visible;
}
.sos-head { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-bottom: 1px solid var(--border); cursor: move; user-select: none; touch-action: none; }
.sos-head .sos-close { cursor: pointer; }
.sos-title { font-weight: 600; }
.sos-model { font-size: 11px; color: var(--muted); background: var(--chip); padding: 2px 8px; border-radius: 999px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 220px; }
.sos-spacer { flex: 1; }
.sos-status { font-size: 12px; color: var(--muted); min-width: 14px; text-align: right; }
.sos-status .dot { display: inline-block; animation: sos-bounce 1.4s infinite ease-in-out; }
.sos-status .dot:nth-child(2) { animation-delay: .2s; }
.sos-status .dot:nth-child(3) { animation-delay: .4s; }
@keyframes sos-bounce { 0%,60%,100% { transform: translateY(0); opacity:.5 } 30% { transform: translateY(-4px); opacity:1 } }
.sos-folds-wrap { position: relative; z-index: 3; }
.sos-folds { display: flex; gap: 6px; padding: 8px 12px 0; flex-wrap: wrap; }
.sos-fold { flex: 1 1 140px; min-width: 120px; border: 1px solid var(--border); border-radius: 8px; background: var(--chip); cursor: pointer; padding: 5px 8px; font: inherit; font-size: 12px; color: var(--muted); text-align: left; }
.sos-fold::after { content: "▾"; float: right; opacity: .7; }
.sos-fold[aria-expanded="true"]::after { content: "▴"; }
.sos-fold-panel { position: absolute; left: 12px; right: 12px; top: calc(100% + 4px); z-index: 4; max-height: 180px; overflow: auto; padding: 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); box-shadow: var(--shadow); }
.sos-source-body, .sos-reason-body { font-size: 12px; color: var(--muted); white-space: pre-wrap; }
.sos-thread { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; }
.sos-body { padding: 12px; white-space: normal; word-break: break-word; }
.sos-body.sos-idle { color: var(--muted); }
.sos-body p { margin: 0 0 8px; }
.sos-body ul, .sos-body ol { margin: 0 0 8px; padding-left: 20px; }
.sos-body li { margin: 2px 0; }
.sos-body h1,.sos-body h2,.sos-body h3 { margin: 6px 0; font-size: 1.05em; }
.sos-body code { background: var(--chip); padding: 1px 4px; border-radius: 4px; font-family: ui-monospace, Consolas, monospace; font-size: .92em; }
.sos-body pre { background: var(--chip); padding: 8px; border-radius: 8px; overflow: auto; }
.sos-body pre code { background: none; padding: 0; }
.sos-body a { color: var(--accent); }
.sos-error { margin: 12px; padding: 8px 10px; border-radius: 8px; background: var(--err-bg); color: var(--err-fg); }
.sos-chat { padding: 0; }
.sos-chat-log { display: flex; flex-direction: column; gap: 10px; }
.sos-chat-log:not(:empty) { padding: 0 12px 12px; }
.sos-turn { display: flex; flex-direction: column; gap: 4px; }
.sos-turn-text { white-space: pre-wrap; word-break: break-word; }
.sos-turn-user .sos-turn-text { color: var(--fg); font-weight: 600; }
.sos-turn-assistant .sos-turn-text { color: var(--fg); }
.sos-turn-user { align-items: stretch; }
.sos-turn-actions { display: flex; justify-content: flex-end; min-height: 22px; opacity: 0; pointer-events: none; }
.sos-turn-user:hover .sos-turn-actions, .sos-turn-user:focus-within .sos-turn-actions { opacity: 1; pointer-events: auto; }
@media (hover: none), (pointer: coarse) {
  .sos-turn-actions { opacity: 1; pointer-events: auto; }
}
.sos-edit { border: none; background: none; color: var(--muted); cursor: pointer; padding: 2px; border-radius: 6px; line-height: 0; }
.sos-edit:hover { background: var(--chip); color: var(--fg); }
.sos-edit svg { width: 16px; height: 16px; display: block; }
.sos-editing { outline: 1px solid var(--border); border-radius: 6px; padding: 2px 4px; }
.sos-composer { display: flex; gap: 8px; align-items: flex-end; padding: 8px 12px 10px; }
.sos-chat-input { flex: 1; resize: vertical; min-height: 40px; max-height: 96px; font: inherit; color: var(--fg); background: var(--bg); border: 1px solid var(--border); border-radius: 8px; padding: 6px 8px; }
.sos-chat-send { width: 36px; height: 36px; border: none; border-radius: 8px; background: #6e2424; color: #fff; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; padding: 0; }
.sos-chat-send svg { width: 14px; height: 16px; display: block; }
.sos-chat-send:disabled { opacity: .55; cursor: default; }
.sos-foot { display: flex; gap: 8px; align-items: center; padding: 10px 12px; border-top: 1px solid var(--border); flex-wrap: wrap; }
.sos-btn { font: inherit; font-size: 13px; cursor: pointer; border: 1px solid var(--border); background: var(--bg); color: var(--fg); border-radius: 8px; padding: 6px 12px; }
.sos-btn:hover { background: var(--chip); }
.sos-btn.primary { border-color: transparent; background: #6e2424; color: #fff; }
.sos-btn:disabled, .sos-chat-input:disabled { opacity: .55; cursor: default; }
.sos-icon { border: none; background: none; color: var(--muted); cursor: pointer; font-size: 18px; line-height: 1; padding: 2px 6px; border-radius: 6px; }
.sos-icon:hover { background: var(--chip); color: var(--fg); }
.sos-grow { flex: 1; }
[hidden] { display: none !important; }
`;

export function applyStyles(root: ShadowRoot, css: string): void {
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
  } catch {
    const style = document.createElement('style');
    style.textContent = css;
    root.appendChild(style);
  }
}
