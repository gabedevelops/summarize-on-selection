// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vova Orig

export interface VisibleViewport {
  left: number;
  top: number;
  width: number;
  height: number;
  scale: number;
}

/** Visible page area. On phones this can differ from the layout viewport after zoom or the browser toolbar. */
export function visibleViewport(): VisibleViewport {
  const view = window.visualViewport;
  if (!view) {
    return {
      left: 0,
      top: 0,
      width: window.innerWidth,
      height: window.innerHeight,
      scale: 1,
    };
  }
  return {
    left: view.offsetLeft,
    top: view.offsetTop,
    width: view.width,
    height: view.height,
    scale: view.scale || 1,
  };
}
