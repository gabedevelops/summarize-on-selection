// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vova Orig

import { visibleViewport } from '../viewport';

const MARGIN = 8;

/** Decide once whether the card should sit above the selection (kept stable while streaming). */
export function shouldPlaceAbove(rect: DOMRect, maxCardHeight: number): boolean {
  const view = visibleViewport();
  const below = view.top + view.height - rect.bottom;
  return below < Math.min(maxCardHeight, 260) && rect.top - view.top > below;
}

/**
 * Position a fixed host so its card sits near `rect`, clamped to the visible viewport.
 * `lockAbove` fixes the vertical side so a growing card doesn't flip mid-stream.
 */
export function placeCard(
  host: HTMLElement,
  card: HTMLElement,
  rect: DOMRect | null,
  lockAbove?: boolean,
): void {
  const view = visibleViewport();
  const cw = card.offsetWidth || 360;
  const ch = card.offsetHeight || 180;
  const minLeft = view.left + MARGIN;
  const minTop = view.top + MARGIN;
  const maxLeft = Math.max(minLeft, view.left + view.width - cw - MARGIN);
  const maxTop = Math.max(minTop, view.top + view.height - ch - MARGIN);

  let left: number;
  let top: number;

  if (!rect || (rect.width === 0 && rect.height === 0)) {
    left = view.left + (view.width - cw) / 2;
    top = Math.max(minTop, view.top + (view.height - ch) / 3);
  } else {
    left = rect.left;
    const above =
      lockAbove ??
      (rect.bottom + MARGIN + ch > view.top + view.height - MARGIN &&
        rect.top - ch - MARGIN >= minTop);
    top = above ? rect.top - ch - MARGIN : rect.bottom + MARGIN;
  }

  left = Math.min(Math.max(minLeft, left), maxLeft);
  top = Math.min(Math.max(minTop, top), maxTop);
  host.style.left = `${Math.round(left)}px`;
  host.style.top = `${Math.round(top)}px`;
}

/** Keep a dragged card inside the visible viewport. */
export function clampCard(host: HTMLElement, card: HTMLElement): void {
  const view = visibleViewport();
  const cw = card.offsetWidth || 360;
  const ch = card.offsetHeight || 180;
  const minLeft = view.left + MARGIN;
  const minTop = view.top + MARGIN;
  const left = Math.min(
    Math.max(minLeft, parseFloat(host.style.left) || 0),
    Math.max(minLeft, view.left + view.width - cw - MARGIN),
  );
  const top = Math.min(
    Math.max(minTop, parseFloat(host.style.top) || 0),
    Math.max(minTop, view.top + view.height - ch - MARGIN),
  );
  host.style.left = `${Math.round(left)}px`;
  host.style.top = `${Math.round(top)}px`;
}
