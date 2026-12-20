// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vova Orig

export const MIN_CHARS = 4;
export const MAX_CHARS = 20000;

export interface SelectionInfo {
  text: string;
  rect: DOMRect | null;
}

export function getSelectionInfo(): SelectionInfo {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return { text: '', rect: null };
  const text = sel.toString().trim().slice(0, MAX_CHARS);
  let rect: DOMRect | null = null;
  try {
    const r = sel.getRangeAt(0).getBoundingClientRect();
    if (r && (r.width || r.height)) rect = r;
  } catch {
    /* detached range */
  }
  return { text, rect };
}

/** Visible page text for a whole-page summary. Prefers article/main when present. */
export function getPageText(): SelectionInfo {
  const preferred = document.querySelector('article, main, [role="main"]');
  const root = (preferred instanceof HTMLElement ? preferred : document.body) ?? document.documentElement;
  const text = (root.innerText || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return { text: text.slice(0, MAX_CHARS), rect: null };
}
