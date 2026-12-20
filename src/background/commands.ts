// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vova Orig

import { browser } from '../lib/polyfill';
import { getSettings } from '../shared/storage';
import { setLocale, t } from '../shared/i18n';
import type { RuntimeMsg } from '../shared/messages';

const MENU_ID = 'sos-summarize';
const PAGE_MENU_ID = 'sos-summarize-page';

function injectable(url?: string): boolean {
  return !!url && (/^https?:\/\//i.test(url) || /^file:\/\//i.test(url));
}

async function sendTrigger(
  tabId: number,
  source: 'hotkey' | 'context-menu' | 'page',
): Promise<void> {
  const msg: RuntimeMsg = { t: 'trigger-summarize', source };
  try {
    await browser.tabs.sendMessage(tabId, msg);
    return;
  } catch {
    /* content script not loaded yet */
  }
  try {
    await browser.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    await browser.tabs.sendMessage(tabId, msg);
  } catch (e) {
    console.error('[sos] trigger failed', e);
  }
}

export async function rebuildContextMenu(): Promise<void> {
  const settings = await getSettings();
  setLocale(settings.uiLanguage);
  try {
    await browser.contextMenus.removeAll();
  } catch {
    /* ignore */
  }
  if (!settings.triggers.menu) return;
  try {
    browser.contextMenus.create({ id: MENU_ID, title: t('cm_summarize'), contexts: ['selection'] });
    browser.contextMenus.create({
      id: PAGE_MENU_ID,
      title: t('cm_summarize_page'),
      contexts: ['page', 'frame', 'selection'],
    });
  } catch {
    /* ignore */
  }
}

export function registerCommands(): void {
  browser.commands?.onCommand.addListener(async (command) => {
    if (command !== 'summarize-selection') return;
    const settings = await getSettings();
    if (!settings.triggers.hotkey) return;
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (tab?.id && injectable(tab.url)) await sendTrigger(tab.id, 'hotkey');
  });

  browser.contextMenus?.onClicked.addListener(async (info, tab) => {
    if (!tab?.id) return;
    if (info.menuItemId === MENU_ID) await sendTrigger(tab.id, 'context-menu');
    else if (info.menuItemId === PAGE_MENU_ID) await sendTrigger(tab.id, 'page');
  });

  browser.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes.settings) void rebuildContextMenu();
  });
}
