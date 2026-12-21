// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vova Orig

import { browser } from '../lib/polyfill';
import type { RuntimeMsg } from '../shared/messages';
import { getSettings, overrideKey, saveSettings } from '../shared/storage';
import type { Settings } from '../shared/storage';
import { setLocale } from '../shared/i18n';
import { resolveTheme } from '../shared/theme';
import { resolveModelSpec } from '../providers/registry';
import type { ChatTurn } from '../providers/types';
import { getPageText, getSelectionInfo, MIN_CHARS } from './selection';
import type { SelectionInfo } from './selection';
import { OverlayCard } from './overlay/overlay-card';
import { FloatingButton } from './triggers/floating-button';
import { PortClient } from './port-client';
import type { StartPayload } from './port-client';

let overlay: OverlayCard | null = null;
let client: PortClient | null = null;
let session: { payload: StartPayload; rect: DOMRect | null } | null = null;
let fbtn: FloatingButton | null = null;
let buttonWired = false;
let pendingSelection: SelectionInfo | null = null;
let opening = false;
let syncTimer: number | null = null;
let pollTimer: number | null = null;
let pollUntil = 0;
let coarsePollTimer: number | null = null;

function close(): void {
  client?.disconnect();
  client = null;
  overlay?.destroy();
  overlay = null;
  session = null;
}

function modelLabel(settings: Settings): string {
  const override = settings.overrides[overrideKey(settings.activeProviderId, settings.activeModelId)];
  const spec = resolveModelSpec(settings.activeProviderId, settings.activeModelId, override);
  if (spec.id) return spec.label && spec.label !== 'Custom model' ? spec.label : spec.id;
  return override?.modelId?.trim() || spec.label;
}

async function open(text: string, rect: DOMRect | null): Promise<void> {
  opening = true;
  close();
  fbtn?.hide();
  try {
    await openOverlay(text, rect);
  } finally {
    opening = false;
  }
}

async function openOverlay(text: string, rect: DOMRect | null): Promise<void> {
  const settings = await getSettings();
  setLocale(settings.uiLanguage);
  const dir = document.dir === 'rtl' ? 'rtl' : 'ltr';

  const payload: StartPayload = {
    providerId: settings.activeProviderId,
    modelId: settings.activeModelId,
    text,
    responseLanguage: settings.responseLanguage,
    compression: settings.compression,
  };
  session = { payload, rect };

  const card = new OverlayCard(resolveTheme(settings.theme), dir, {
    onClose: close,
    onSummarize: () => startSummarize(),
    onRegenerate: () => startSummarize(),
    onChat: (question, history) => startChat(question, history),
    onOpenSettings: () => browser.runtime.sendMessage({ t: 'open-options' } as RuntimeMsg),
    onReasoningChange: (value) => {
      void saveReasoning(settings.activeProviderId, settings.activeModelId, value);
    },
  });
  overlay = card;
  card.mount(rect);
  card.setSource(text);
  card.setModel(modelLabel(settings));
  const override = settings.overrides[overrideKey(settings.activeProviderId, settings.activeModelId)];
  const spec = resolveModelSpec(settings.activeProviderId, settings.activeModelId, override);
  const effortValues = spec.capabilities.reasoningEffort?.values?.length
    ? [...spec.capabilities.reasoningEffort.values]
    : ['minimal', 'low', 'medium', 'high', 'xhigh', 'max'];
  card.setReasoning(
    effortValues,
    override?.reasoningEffort ?? null,
    spec.capabilities.reasoningEffort?.default ?? 'medium',
  );

  client = new PortClient({
    onAccepted: (label) => card.setModel(label && label !== 'Custom model' ? label : modelLabel(settings)),
    onDelta: (v) => card.appendText(v),
    onReasoning: (v) => card.appendReasoning(v),
    onDone: () => card.done(),
    onWorking: () => card.working(),
    onError: (code, message, debug) =>
      card.showError(code, message, debug, code === 'no_key' || code === 'no_permission'),
  });
}

function startSummarize(): void {
  if (!session || !overlay || !client) return;
  overlay.beginSummarize();
  client.abort();
  client.start({ ...session.payload, mode: 'summarize', reasoningEffort: overlay.getReasoningEffort() });
}

function startChat(question: string, history: ChatTurn[]): void {
  if (!session || !overlay || !client) return;
  const summary = overlay.getSummary();
  if (!summary) return;
  const current = overlay.getChatHistory();
  if (history.length < current.length) overlay.replaceChatFrom(history.length, question);
  else overlay.beginChat(question);
  client.abort();
  client.start({
    ...session.payload,
    mode: 'chat',
    summary,
    question,
    history,
    reasoningEffort: overlay.getReasoningEffort(),
  });
}

async function saveReasoning(providerId: Settings['activeProviderId'], modelId: string, value: string): Promise<void> {
  const settings = await getSettings();
  const key = overrideKey(providerId, modelId);
  const next = { ...settings.overrides[key] };
  if (value) next.reasoningEffort = value;
  else delete next.reasoningEffort;
  await saveSettings({
    overrides: {
      ...settings.overrides,
      [key]: next,
    },
  });
}

function trigger(): void {
  const info = getSelectionInfo();
  if (info.text.length < MIN_CHARS) return;
  void open(info.text, info.rect);
}

function triggerPage(): void {
  const info = getPageText();
  if (!info.text) return;
  void open(info.text, info.rect);
}

// ---- floating button -------------------------------------------------------

function currentSelection(): SelectionInfo | null {
  const live = getSelectionInfo();
  if (live.text.length >= MIN_CHARS) return live;
  if (pendingSelection && pendingSelection.text.length >= MIN_CHARS) return pendingSelection;
  return null;
}

function syncButton(): void {
  if (overlay || opening || !fbtn) return;
  const info = getSelectionInfo();
  if (info.text.length >= MIN_CHARS) {
    pendingSelection = info;
    fbtn.show();
    return;
  }
  // Keep the last selected text: a mobile tap can collapse the page selection
  // before the TL;DR button reads it.
  fbtn.hide();
}

function scheduleSync(delay = 80): void {
  if (syncTimer != null) window.clearTimeout(syncTimer);
  syncTimer = window.setTimeout(() => {
    syncTimer = null;
    syncButton();
  }, delay);
}

function selectionIsActive(): boolean {
  return getSelectionInfo().text.length >= MIN_CHARS;
}

function armSelectionPoll(): void {
  // Long-press selection on Firefox Android can finish after the finger lifts,
  // and handle drags can last longer than a couple of seconds.
  pollUntil = Date.now() + 8000;
  if (pollTimer != null) return;
  const tick = (): void => {
    syncButton();
    if (!overlay && (Date.now() < pollUntil || selectionIsActive())) {
      pollTimer = window.setTimeout(tick, 200);
      return;
    }
    pollTimer = null;
  };
  pollTimer = window.setTimeout(tick, 200);
}

function startCoarsePoll(): void {
  if (coarsePollTimer != null) return;
  if (!window.matchMedia('(pointer: coarse)').matches) return;
  // Older Firefox Android builds skip mouseup, touchend, and selectionchange.
  coarsePollTimer = window.setInterval(() => {
    if (!overlay && !opening) syncButton();
  }, 300);
}

function stopCoarsePoll(): void {
  if (coarsePollTimer == null) return;
  window.clearInterval(coarsePollTimer);
  coarsePollTimer = null;
}

function onSelectionSignal(): void {
  scheduleSync();
}

function onPointerDown(e: Event): void {
  if (!fbtn) return;
  if (fbtn.containsEvent(e)) return;
  fbtn.hide();
  armSelectionPoll();
}

function setupButton(enabled: boolean): void {
  if (enabled && !buttonWired) {
    fbtn = new FloatingButton(() => {
      const info = currentSelection();
      fbtn?.hide();
      if (info) void open(info.text, info.rect);
      pendingSelection = null;
    });
    // Firefox Android often skips mouseup/touchend after a long-press selection.
    // selectionchange covers current mobile Firefox; polling covers older builds.
    document.addEventListener('selectionchange', onSelectionSignal);
    document.addEventListener('mouseup', onSelectionSignal, true);
    document.addEventListener('pointerup', onSelectionSignal, true);
    document.addEventListener('touchend', onSelectionSignal, true);
    document.addEventListener('touchcancel', onSelectionSignal, true);
    document.addEventListener('contextmenu', onSelectionSignal, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('touchstart', onPointerDown, { capture: true, passive: true });
    window.visualViewport?.addEventListener('resize', onSelectionSignal);
    window.visualViewport?.addEventListener('scroll', onSelectionSignal);
    startCoarsePoll();
    buttonWired = true;
  } else if (!enabled && buttonWired) {
    document.removeEventListener('selectionchange', onSelectionSignal);
    document.removeEventListener('mouseup', onSelectionSignal, true);
    document.removeEventListener('pointerup', onSelectionSignal, true);
    document.removeEventListener('touchend', onSelectionSignal, true);
    document.removeEventListener('touchcancel', onSelectionSignal, true);
    document.removeEventListener('contextmenu', onSelectionSignal, true);
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('touchstart', onPointerDown, true);
    window.visualViewport?.removeEventListener('resize', onSelectionSignal);
    window.visualViewport?.removeEventListener('scroll', onSelectionSignal);
    if (syncTimer != null) window.clearTimeout(syncTimer);
    if (pollTimer != null) window.clearTimeout(pollTimer);
    stopCoarsePoll();
    syncTimer = null;
    pollTimer = null;
    pendingSelection = null;
    fbtn?.hide();
    fbtn = null;
    buttonWired = false;
  }
}

async function init(): Promise<void> {
  const settings = await getSettings();
  setLocale(settings.uiLanguage);
  setupButton(settings.triggers.button);
  syncButton();
  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync' || !changes.settings) return;
    const s = changes.settings.newValue as Settings | undefined;
    if (!s) return;
    setLocale(s.uiLanguage);
    setupButton(s.triggers?.button ?? true);
  });
}

// Guard against double-injection (static content script + on-demand executeScript).
const sosWindow = window as Window & { __sosLoaded?: boolean };
if (!sosWindow.__sosLoaded) {
  sosWindow.__sosLoaded = true;
  browser.runtime.onMessage.addListener((raw: unknown) => {
    const msg = raw as RuntimeMsg;
    if (msg.t !== 'trigger-summarize') return;
    if (msg.source === 'page') triggerPage();
    else trigger();
  });
  void init();
}
