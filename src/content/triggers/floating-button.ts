// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vova Orig

import { applyStyles } from '../overlay/styles';
import { visibleViewport } from '../viewport';

const CSS = `
:host { all: initial; }
.b { position: fixed; left: 12px; top: 50%; transform: translateY(-50%); z-index: 2147483646; }
button {
  display: flex; align-items: center; gap: 5px;
  font: 12px/1 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
  background: #6e2424; color: #fff; border: none; border-radius: 8px;
  padding: 6px 9px; cursor: pointer; box-shadow: 0 4px 14px rgba(0,0,0,.28);
  touch-action: manipulation; -webkit-tap-highlight-color: transparent;
}
button:hover { background: #5a1c1c; }
svg { width: 14px; height: 14px; }
@media (pointer: coarse) {
  button { min-height: 44px; padding: 10px 14px; font-size: 14px; border-radius: 10px; }
  svg { width: 16px; height: 16px; }
}
`;

export class FloatingButton {
  private host: HTMLElement;
  private root: ShadowRoot;
  private wrap: HTMLElement;
  private onActivate: () => void;
  private activatedByPointer = false;
  private placeOnViewport = (): void => this.place();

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
    // Keep the page selection: a tap would otherwise collapse it before the overlay reads it.
    // On touch, preventing the press also suppresses click, so activation happens on pointerup.
    const keepSelection = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    btn.addEventListener('pointerdown', (e) => {
      keepSelection(e);
      this.activatedByPointer = false;
    });
    btn.addEventListener('mousedown', keepSelection);
    btn.addEventListener('touchstart', keepSelection, { passive: false });
    btn.addEventListener('pointerup', (e) => {
      const pe = e as PointerEvent;
      if (pe.pointerType === 'mouse' && pe.button !== 0) return;
      keepSelection(e);
      this.activatedByPointer = true;
      this.onActivate();
    });
    btn.addEventListener('click', (e) => {
      keepSelection(e);
      if (this.activatedByPointer) {
        this.activatedByPointer = false;
        return;
      }
      this.onActivate();
    });
  }

  show(): void {
    if (!this.host.isConnected) {
      document.documentElement.appendChild(this.host);
      window.visualViewport?.addEventListener('resize', this.placeOnViewport);
      window.visualViewport?.addEventListener('scroll', this.placeOnViewport);
      window.addEventListener('resize', this.placeOnViewport);
    }
    this.place();
  }

  hide(): void {
    if (!this.host.isConnected) return;
    window.visualViewport?.removeEventListener('resize', this.placeOnViewport);
    window.visualViewport?.removeEventListener('scroll', this.placeOnViewport);
    window.removeEventListener('resize', this.placeOnViewport);
    this.host.remove();
  }

  contains(node: EventTarget | null): boolean {
    return node instanceof Node && (this.host === node || this.host.contains(node));
  }

  containsEvent(e: Event): boolean {
    return e.composedPath().includes(this.host) || this.contains(e.target);
  }

  private place(): void {
    const view = visibleViewport();
    const scale = 1 / view.scale;
    const left = view.left + 12 * scale;
    const top = view.top + view.height / 2;
    this.wrap.style.left = `${Math.round(left)}px`;
    this.wrap.style.right = 'auto';
    this.wrap.style.top = `${Math.round(top)}px`;
    this.wrap.style.bottom = 'auto';
    this.wrap.style.transformOrigin = 'left center';
    this.wrap.style.transform = `translateY(-50%) scale(${scale})`;
  }
}
