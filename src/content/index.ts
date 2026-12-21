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
import { OverlayCard } from './overlay/overlay-card';
import { FloatingButton } from './triggers/floating-button';
import { PortClient } from './port-client';
import type { StartPayload } from './port-client';

let overlay: OverlayCard | null = null;
let client: PortClient | null = null;
let session: { payload: StartPayload; rect: DOMRect | null } | null = null;
let fbtn: FloatingButton | null = null;
let buttonWired = false;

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
  close();
  fbtn?.hide();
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

function onMouseUp(e: MouseEvent): void {
  if (overlay || !fbtn) return;
  if (fbtn.contains(e.target)) return;
  setTimeout(() => {
    if (overlay || !fbtn) return;
    const info = getSelectionInfo();
    if (info.text.length >= MIN_CHARS) fbtn.show();
    else fbtn.hide();
  }, 0);
}

function onMouseDown(e: MouseEvent): void {
  if (fbtn && !fbtn.contains(e.target)) fbtn.hide();
}

function setupButton(enabled: boolean): void {
  if (enabled && !buttonWired) {
    fbtn = new FloatingButton(() => {
      const info = getSelectionInfo();
      fbtn?.hide();
      if (info.text.length >= MIN_CHARS) void open(info.text, info.rect);
    });
    document.addEventListener('mouseup', onMouseUp, true);
    document.addEventListener('mousedown', onMouseDown, true);
    buttonWired = true;
  } else if (!enabled && buttonWired) {
    document.removeEventListener('mouseup', onMouseUp, true);
    document.removeEventListener('mousedown', onMouseDown, true);
    fbtn?.hide();
    fbtn = null;
    buttonWired = false;
  }
}

async function init(): Promise<void> {
  const settings = await getSettings();
  setLocale(settings.uiLanguage);
  setupButton(settings.triggers.button);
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
