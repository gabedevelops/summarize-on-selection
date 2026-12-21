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
.sos-resize { position: absolute; width: 16px; height: 16px; z-index: 8; touch-action: none; }
.sos-resize-nw { left: -3px; top: -3px; cursor: nwse-resize; }
.sos-resize-ne { right: -3px; top: -3px; cursor: nesw-resize; }
.sos-resize-sw { left: -3px; bottom: -3px; cursor: nesw-resize; }
.sos-resize-se { right: -3px; bottom: -3px; cursor: nwse-resize; }
.sos-head { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-bottom: 1px solid var(--border); cursor: move; user-select: none; touch-action: none; }
.sos-head .sos-close { cursor: pointer; }
.sos-title { font-weight: 600; }
.sos-model { font-size: 11px; color: var(--muted); background: var(--chip); padding: 2px 8px; border-radius: 999px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 220px; }
.sos-summary { display: flex; align-items: center; justify-content: flex-start; gap: 6px; width: fit-content; max-width: 100%; padding: 10px 12px 4px; }
.sos-summary .sos-body { flex: 0 1 auto; width: fit-content; max-width: calc(100% - 34px); min-width: 0; }
.sos-regen-icon { border: none; background: none; color: var(--muted); cursor: pointer; padding: 3px; border-radius: 6px; line-height: 0; flex: 0 0 auto; }
.sos-regen-icon:hover { background: var(--chip); color: var(--fg); }
.sos-regen-icon .sos-glyph { width: 16px; height: 16px; }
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
.sos-fold-panel { position: absolute; left: 12px; right: 12px; top: calc(100% + 4px); z-index: 4; max-height: 180px; overflow: auto; scrollbar-width: none; padding: 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); box-shadow: var(--shadow); }
.sos-source-body, .sos-reason-body { font-size: 12px; color: var(--muted); white-space: pre-wrap; }
.sos-thread { flex: 1; min-height: 0; overflow-x: hidden; overflow-y: auto; display: flex; flex-direction: column; scrollbar-width: none; }
.sos-thread::-webkit-scrollbar, .sos-fold-panel::-webkit-scrollbar, .sos-body pre::-webkit-scrollbar { width: 0; height: 0; display: none; }
.sos-body { padding: 12px; white-space: normal; word-break: break-word; }
.sos-body.sos-idle { color: var(--muted); }
.sos-body.sos-idle:empty { display: none; padding: 0; }
.sos-summary:has(.sos-body.sos-idle:empty) { display: none; }
.sos-body:not(.sos-idle):not(:empty) { margin: 0; padding: 10px 12px; background: var(--chip); border-radius: 16px; border-bottom-left-radius: 4px; }
.sos-body p { margin: 0 0 8px; }
.sos-body ul, .sos-body ol { margin: 0 0 8px; padding-left: 20px; }
.sos-body li { margin: 2px 0; }
.sos-body h1,.sos-body h2,.sos-body h3 { margin: 6px 0; font-size: 1.05em; }
.sos-body code { background: var(--chip); padding: 1px 4px; border-radius: 4px; font-family: ui-monospace, Consolas, monospace; font-size: .92em; }
.sos-body pre { background: var(--chip); padding: 8px; border-radius: 8px; overflow: auto; scrollbar-width: none; }
.sos-body pre code { background: none; padding: 0; }
.sos-body a { color: var(--accent); }
.sos-error { margin: 12px; padding: 8px 10px; border-radius: 8px; background: var(--err-bg); color: var(--err-fg); }
.sos-chat { padding: 0; }
.sos-chat-log { display: flex; flex-direction: column; gap: 6px; }
.sos-chat-log:not(:empty) { padding: 6px 12px 8px; }
.sos-turn { display: flex; flex-direction: column; gap: 2px; }
.sos-turn-user { align-items: flex-end; }
.sos-turn-assistant { align-items: flex-start; }
.sos-turn-main { display: flex; align-items: center; justify-content: flex-end; gap: 6px; max-width: 100%; }
.sos-turn-assistant .sos-turn-main { justify-content: flex-start; }
.sos-turn-text { white-space: pre-wrap; word-break: break-word; max-width: calc(100% - 34px); padding: 8px 12px; border-radius: 16px; }
.sos-turn-user .sos-turn-text { color: #fff; background: #6e2424; border-bottom-right-radius: 4px; }
.sos-turn-assistant .sos-turn-text { color: var(--fg); background: var(--chip); border-bottom-left-radius: 4px; }
.sos-turn-actions { display: flex; align-items: center; width: 28px; flex: 0 0 28px; opacity: 0; pointer-events: none; }
.sos-summary-regen { width: 28px; flex: 0 0 28px; opacity: 0; pointer-events: none; }
.sos-turn-main:hover .sos-turn-actions, .sos-turn-main:focus-within .sos-turn-actions, .sos-summary:hover .sos-summary-regen, .sos-summary:focus-within .sos-summary-regen { opacity: 1; pointer-events: auto; }
@media (hover: none) and (pointer: coarse) {
  .sos-turn-actions, .sos-summary-regen { opacity: 1; pointer-events: auto; }
}
.sos-edit { border: none; background: transparent; color: #fff; cursor: pointer; padding: 3px; border-radius: 6px; line-height: 0; }
.sos-edit:hover { background: transparent; }
.sos-edit .sos-glyph { width: 18px; height: 18px; }
.sos-glyph { display: block; width: 16px; height: 16px; background: currentColor; -webkit-mask: var(--glyph) center / contain no-repeat; mask: var(--glyph) center / contain no-repeat; }
.sos-editing { outline: 1px solid rgba(255,255,255,.45); }
.sos-composer { display: flex; gap: 8px; align-items: flex-end; padding: 8px 12px 10px; }
.sos-chat-input { flex: 1; resize: none; min-height: 40px; max-height: 96px; font: inherit; color: var(--fg); background: var(--bg); border: 1px solid var(--border); border-radius: 16px; padding: 8px 10px; scrollbar-width: none; }
.sos-chat-input::-webkit-scrollbar { width: 0; height: 0; display: none; }
.sos-chat-send { width: 36px; height: 36px; border: none; border-radius: 50%; background: #6e2424; color: #fff; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; padding: 0; }
.sos-chat-send .sos-glyph { width: 16px; height: 16px; }
.sos-chat-send:disabled { opacity: .55; cursor: default; }
.sos-foot { display: flex; gap: 8px; align-items: center; padding: 10px 12px; border-top: 1px solid var(--border); flex-wrap: wrap; position: relative; }
.sos-reason-pick { position: relative; }
.sos-reason-btn { font: inherit; font-size: 12px; cursor: pointer; border: 1px solid var(--border); background: var(--bg); color: var(--fg); border-radius: 8px; padding: 6px 10px; }
.sos-reason-btn::after { content: "▾"; margin-left: 6px; opacity: .7; }
.sos-reason-frame { position: absolute; left: 0; bottom: calc(100% + 6px); z-index: 6; width: 188px; padding: 10px; border: 1px solid var(--border); border-radius: 10px; background: var(--bg); box-shadow: var(--shadow); }
.sos-reason-name { font-size: 12px; color: var(--fg); margin-bottom: 8px; }
.sos-reason-slider { width: 100%; appearance: none; height: 6px; border-radius: 999px; background: linear-gradient(to right, #6e2424 var(--fill, 0%), var(--chip) var(--fill, 0%)); outline: none; }
.sos-reason-slider::-webkit-slider-thumb { appearance: none; width: 16px; height: 16px; border-radius: 50%; background: #6e2424; border: 2px solid #fff; cursor: pointer; }
.sos-reason-slider::-moz-range-thumb { width: 16px; height: 16px; border-radius: 50%; background: #6e2424; border: 2px solid #fff; cursor: pointer; }
.sos-settings-icon { border: none; background: none; color: #8b8b8b; cursor: pointer; padding: 4px; border-radius: 6px; line-height: 0; }
.sos-settings-icon:hover { background: var(--chip); }
.sos-settings-icon .sos-glyph { width: 18px; height: 18px; }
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
