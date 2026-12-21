// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vova Orig

import { applyStyles } from '../overlay/styles';

const CSS = `
:host { all: initial; }
.b { position: fixed; left: 12px; top: 50%; transform: translateY(-50%); z-index: 2147483646; }
button {
  display: flex; align-items: center; gap: 5px;
  font: 12px/1 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
  background: #6e2424; color: #fff; border: none; border-radius: 8px;
  padding: 6px 9px; cursor: pointer; box-shadow: 0 4px 14px rgba(0,0,0,.28);
}
button:hover { background: #5a1c1c; }
svg { width: 14px; height: 14px; }
`;

export class FloatingButton {
  private host: HTMLElement;
  private root: ShadowRoot;
  private wrap: HTMLElement;
  private onActivate: () => void;

  constructor(onActivate: () => void) {
    this.onActivate = onActivate;
    this.host = document.createElement('div');
    this.root = this.host.attachShadow({ mode: 'open' });
    applyStyles(this.root, CSS);
    this.wrap = document.createElement('div');
    this.wrap.className = 'b';
    this.wrap.innerHTML = `<button type="button" aria-label="Summarize">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h10M4 18h7"/></svg>
      <span>TL;DR</span></button>`;
    this.root.appendChild(this.wrap);

    const btn = this.wrap.querySelector('button')!;
    // preventDefault on mousedown so the page selection is not collapsed before click;
    // stopPropagation so the gesture cannot reach a freshly-mounted overlay's outside-click handler.
    btn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.onActivate();
    });
  }

  show(): void {
    if (!this.host.isConnected) document.documentElement.appendChild(this.host);
    this.wrap.style.left = '12px';
    this.wrap.style.right = 'auto';
    this.wrap.style.top = '50%';
    this.wrap.style.bottom = 'auto';
    this.wrap.style.transform = 'translateY(-50%)';
  }

  hide(): void {
    this.host.remove();
  }

  contains(node: EventTarget | null): boolean {
    return node instanceof Node && (this.host === node || this.host.contains(node));
  }
}
