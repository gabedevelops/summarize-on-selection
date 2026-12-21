// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vova Orig

import { t } from '../../shared/i18n';
import type { ChatTurn } from '../../providers/types';
import type { ErrorCode } from '../../shared/messages';
import { OVERLAY_CSS, applyStyles } from './styles';
import { clampCard, placeCard, shouldPlaceAbove } from './position';
import { visibleViewport } from '../viewport';
import { renderMarkdown } from './markdown';
import editIcon from '../../icons/edit.png';
import gearIcon from '../../icons/gear.png';
import regenIcon from '../../icons/regen.png';
import sendIcon from '../../icons/send.png';

function glyph(url: string): HTMLSpanElement {
  const mark = document.createElement('span');
  mark.className = 'sos-glyph';
  mark.style.setProperty('--glyph', `url("${url}")`);
  return mark;
}

export interface OverlayCallbacks {
  onClose: () => void;
  onSummarize: () => void;
  onRegenerate: () => void;
  onChat: (question: string, history: ChatTurn[]) => void;
  onOpenSettings: () => void;
  onReasoningChange?: (value: string) => void;
}

const SKELETON = `
<div class="sos-root">
  <div class="sos-card" role="dialog" aria-modal="false" tabindex="-1">
    <div class="sos-head">
      <span class="sos-title"></span>
      <span class="sos-model" hidden></span>
      <span class="sos-spacer"></span>
      <span class="sos-status"></span>
      <button class="sos-icon sos-close" type="button">×</button>
    </div>
    <div class="sos-folds-wrap">
      <div class="sos-folds">
        <button class="sos-fold sos-source" type="button" hidden aria-expanded="false"></button>
        <button class="sos-fold sos-reason" type="button" hidden aria-expanded="false"></button>
      </div>
      <div class="sos-fold-panel" hidden>
        <div class="sos-source-body"></div>
        <div class="sos-reason-body" hidden></div>
      </div>
    </div>
    <div class="sos-thread">
      <div class="sos-summary">
        <div class="sos-body" aria-live="polite"></div>
        <button class="sos-regen-icon sos-summary-regen" type="button" hidden></button>
      </div>
      <div class="sos-error" hidden></div>
      <div class="sos-chat">
        <div class="sos-chat-log"></div>
      </div>
    </div>
    <div class="sos-composer" hidden>
      <textarea class="sos-chat-input" rows="2"></textarea>
      <button class="sos-chat-send" type="button"></button>
    </div>
    <div class="sos-foot">
      <div class="sos-reason-pick" hidden>
        <button class="sos-reason-btn" type="button"></button>
        <div class="sos-reason-frame" hidden>
          <div class="sos-reason-name"></div>
          <input class="sos-reason-slider" type="range" min="0" max="0" step="1" />
        </div>
      </div>
      <button class="sos-btn primary sos-summarize" type="button"></button>
      <span class="sos-grow"></span>
      <button class="sos-settings-icon" type="button"></button>
      <button class="sos-btn sos-logs" type="button" hidden></button>
    </div>
    <div class="sos-resize sos-resize-nw" data-resize="nw"></div>
    <div class="sos-resize sos-resize-ne" data-resize="ne"></div>
    <div class="sos-resize sos-resize-sw" data-resize="sw"></div>
    <div class="sos-resize sos-resize-se" data-resize="se"></div>
  </div>
</div>`;

export class OverlayCard {
  private host: HTMLElement;
  private root: ShadowRoot;
  private el: Record<string, HTMLElement>;
  private rect: DOMRect | null = null;
  private text = '';
  private reasoning = '';
  private debug = '';
  private workingShown = false;
  private placeAbove = false;
  private rafPending = false;
  private dragged = false;
  private openedAt = 0;
  private dragOrigin: { x: number; y: number; left: number; top: number } | null = null;
  private resizeOrigin: {
    x: number;
    y: number;
    left: number;
    top: number;
    width: number;
    height: number;
    corner: string;
  } | null = null;
  private openFold: 'source' | 'reason' | null = null;
  private busy = false;
  private chatMode = false;
  private turns: ChatTurn[] = [];
  private streamingTurn: HTMLElement | null = null;
  private editingTurn: HTMLElement | null = null;
  private editingOriginal = '';
  private reasonValues: string[] = [];
  private reasonChoice: string | null = null;
  private reasonDefault = '';
  private cb: OverlayCallbacks;

  constructor(theme: 'light' | 'dark', dir: 'ltr' | 'rtl', cb: OverlayCallbacks) {
    this.cb = cb;
    this.host = document.createElement('div');
    this.host.style.cssText = 'position:fixed;top:0;left:0;z-index:2147483647;';
    this.root = this.host.attachShadow({ mode: 'open' });
    applyStyles(this.root, OVERLAY_CSS);
    const wrap = document.createElement('div');
    wrap.innerHTML = SKELETON;
    this.root.appendChild(wrap);

    const q = (sel: string) => this.root.querySelector(sel) as HTMLElement;
    (q('.sos-root') as HTMLElement).setAttribute('data-theme', theme);
    (q('.sos-root') as HTMLElement).setAttribute('dir', dir);
    this.el = {
      card: q('.sos-card'),
      head: q('.sos-head'),
      thread: q('.sos-thread'),
      foldPanel: q('.sos-fold-panel'),
      title: q('.sos-title'),
      model: q('.sos-model'),
      status: q('.sos-status'),
      body: q('.sos-body'),
      reason: q('.sos-reason'),
      reasonSummary: q('.sos-reason'),
      reasonBody: q('.sos-reason-body'),
      error: q('.sos-error'),
      source: q('.sos-source'),
      sourceSummary: q('.sos-source'),
      sourceBody: q('.sos-source-body'),
      chat: q('.sos-chat'),
      chatLog: q('.sos-chat-log'),
      composer: q('.sos-composer'),
      chatInput: q('.sos-chat-input'),
      chatSend: q('.sos-chat-send'),
      summarize: q('.sos-summarize'),
      regen: q('.sos-summary-regen'),
      settings: q('.sos-settings-icon'),
      logs: q('.sos-logs'),
      close: q('.sos-close'),
      reasonPick: q('.sos-reason-pick'),
      reasonBtn: q('.sos-reason-btn'),
      reasonFrame: q('.sos-reason-frame'),
      reasonName: q('.sos-reason-name'),
      reasonSlider: q('.sos-reason-slider'),
    };

    this.el.title!.textContent = t('ov_title');
    this.el.reasonSummary!.textContent = t('ov_reasoning');
    this.el.sourceSummary!.textContent = t('ov_source');
    this.el.summarize!.textContent = t('ov_summarize');
    this.el.regen!.replaceChildren(glyph(regenIcon));
    this.el.regen!.title = t('ov_regenerate');
    this.el.regen!.setAttribute('aria-label', t('ov_regenerate'));
    this.el.settings!.replaceChildren(glyph(gearIcon));
    this.el.settings!.title = t('ov_open_settings');
    this.el.settings!.setAttribute('aria-label', t('ov_open_settings'));
    this.el.logs!.textContent = t('ov_copy_logs');
    this.el.reasonBtn!.textContent = t('ov_reason_default');
    this.el.close!.title = t('ov_close');
    this.el.chatSend!.replaceChildren(glyph(sendIcon));
    this.el.chatSend!.title = t('ov_chat_send');
    this.el.chatSend!.setAttribute('aria-label', t('ov_chat_send'));
    (this.el.chatInput as HTMLTextAreaElement).placeholder = t('ov_chat_placeholder');

    this.el.close!.addEventListener('click', () => this.cb.onClose());
    this.el.summarize!.addEventListener('click', () => this.cb.onSummarize());
    this.el.regen!.addEventListener('click', () => this.cb.onRegenerate());
    this.el.settings!.addEventListener('click', () => this.cb.onOpenSettings());
    this.el.reasonBtn!.addEventListener('click', () => {
      const frame = this.el.reasonFrame!;
      frame.hidden = !frame.hidden;
    });
    this.el.reasonSlider!.addEventListener('input', () => this.onReasonSlide());
    this.el.logs!.addEventListener('click', () => this.copyLogs());
    this.el.sourceSummary!.addEventListener('click', () => this.toggleFold('source'));
    this.el.reasonSummary!.addEventListener('click', () => this.toggleFold('reason'));
    this.el.chatSend!.addEventListener('click', () => this.submitChat());
    this.el.chatInput!.addEventListener('keydown', (e) => {
      const key = e as KeyboardEvent;
      if (key.key === 'Enter' && !key.shiftKey) {
        key.preventDefault();
        this.submitChat();
      }
    });

    this.onKeydown = this.onKeydown.bind(this);
    this.onResize = this.onResize.bind(this);
    this.onDocMouseDown = this.onDocMouseDown.bind(this);
    this.onDragMove = this.onDragMove.bind(this);
    this.onDragEnd = this.onDragEnd.bind(this);
    this.onResizeMove = this.onResizeMove.bind(this);
    this.onResizeEnd = this.onResizeEnd.bind(this);
    this.el.head!.addEventListener('pointerdown', (e) => this.onHeadPointerDown(e as PointerEvent));
    this.root.querySelectorAll<HTMLElement>('.sos-resize').forEach((handle) => {
      handle.addEventListener('pointerdown', (e) => this.onResizePointerDown(e as PointerEvent, handle.dataset.resize ?? 'se'));
    });
  }

  mount(rect: DOMRect | null): void {
    this.rect = rect;
    this.openedAt = Date.now();
    const view = visibleViewport();
    if (rect) this.placeAbove = shouldPlaceAbove(rect, Math.min(view.height * 0.7, 640));
    document.addEventListener('keydown', this.onKeydown, true);
    window.addEventListener('resize', this.onResize, true);
    window.visualViewport?.addEventListener('resize', this.onResize);
    window.visualViewport?.addEventListener('scroll', this.onResize);
    window.addEventListener('pointerdown', this.onDocMouseDown, true);
    (document.fullscreenElement ?? document.documentElement).appendChild(this.host);
    this.showIdle();
    this.reposition();
    this.el.card!.focus({ preventScroll: true });
  }

  private showIdle(): void {
    this.busy = false;
    this.chatMode = false;
    this.el.body!.textContent = '';
    this.el.body!.classList.add('sos-idle');
    this.el.summarize!.hidden = false;
    this.el.regen!.hidden = true;
    this.el.composer!.hidden = true;
    this.el.chatLog!.textContent = '';
    this.closeFold();
    this.setLoading(false);
  }

  private setLoading(on: boolean): void {
    this.el.status!.innerHTML = on ? '<span class="dot">.</span><span class="dot">.</span><span class="dot">.</span>' : '';
  }

  setModel(label: string): void {
    this.el.model!.textContent = label;
    this.el.model!.hidden = !label;
  }

  setReasoning(values: string[], selected: string | null, fallback: string): void {
    this.reasonValues = values;
    this.reasonDefault = fallback;
    this.reasonChoice = selected && values.includes(selected) ? selected : null;
    this.el.reasonPick!.hidden = values.length === 0;
    this.el.reasonFrame!.hidden = true;
    const slider = this.el.reasonSlider as HTMLInputElement;
    slider.max = String(values.length);
    const index = this.reasonChoice ? values.indexOf(this.reasonChoice) : values.length;
    slider.value = String(Math.max(0, index));
    this.renderReasoning();
  }

  getReasoningEffort(): string | undefined {
    return this.reasonChoice ?? undefined;
  }

  private reasonLabel(value: string): string {
    const key = `ov_reason_${value}` as Parameters<typeof t>[0];
    const labeled = t(key);
    return labeled === key ? value : labeled;
  }

  private renderReasoning(): void {
    const slider = this.el.reasonSlider as HTMLInputElement;
    const index = Number(slider.value) || 0;
    const atDefault = index >= this.reasonValues.length;
    const value = atDefault ? '' : (this.reasonValues[index] ?? '');
    const shown = atDefault || !this.reasonChoice ? t('ov_reason_default') : this.reasonLabel(this.reasonChoice);
    this.el.reasonBtn!.textContent = shown;
    this.el.reasonName!.textContent = `${t('ov_reasoning')}: ${atDefault ? t('ov_reason_default') : this.reasonLabel(value)}`;
    const max = Math.max(1, this.reasonValues.length);
    slider.style.setProperty('--fill', `${(index / max) * 100}%`);
  }

  private onReasonSlide(): void {
    const slider = this.el.reasonSlider as HTMLInputElement;
    const index = Number(slider.value) || 0;
    if (index >= this.reasonValues.length) {
      this.reasonChoice = null;
      this.renderReasoning();
      this.cb.onReasoningChange?.('');
      return;
    }
    const value = this.reasonValues[index];
    if (!value) return;
    this.reasonChoice = value;
    this.renderReasoning();
    this.cb.onReasoningChange?.(value);
  }

  setSource(text: string): void {
    this.el.sourceBody!.textContent = text;
    this.el.source!.hidden = false;
  }

  private toggleFold(which: 'source' | 'reason'): void {
    if (this.openFold === which) this.closeFold();
    else this.openFoldPanel(which);
  }

  private openFoldPanel(which: 'source' | 'reason'): void {
    this.openFold = which;
    this.el.foldPanel!.hidden = false;
    this.el.sourceBody!.hidden = which !== 'source';
    this.el.reasonBody!.hidden = which !== 'reason';
    this.el.sourceSummary!.setAttribute('aria-expanded', which === 'source' ? 'true' : 'false');
    this.el.reasonSummary!.setAttribute('aria-expanded', which === 'reason' ? 'true' : 'false');
  }

  private closeFold(): void {
    this.openFold = null;
    this.el.foldPanel!.hidden = true;
    this.el.sourceSummary!.setAttribute('aria-expanded', 'false');
    this.el.reasonSummary!.setAttribute('aria-expanded', 'false');
  }

  getSummary(): string {
    return this.text;
  }

  getChatHistory(): ChatTurn[] {
    return this.turns.map((turn) => ({ ...turn }));
  }

  private restoreLoading(): void {
    if (this.workingShown) {
      this.workingShown = false;
      this.setLoading(true);
    }
  }

  appendText(value: string): void {
    this.restoreLoading();
    if (this.chatMode) {
      this.appendChatDelta(value);
      return;
    }
    this.text += value;
    const thread = this.el.thread as HTMLElement;
    const atBottom = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 24;
    const prev = thread.scrollTop;
    renderMarkdown(this.el.body as HTMLElement, this.text);
    thread.scrollTop = atBottom ? thread.scrollHeight : prev;
    this.scheduleReposition();
  }

  appendReasoning(value: string): void {
    this.restoreLoading();
    this.reasoning += value;
    this.el.reasonBody!.textContent = this.reasoning;
    this.el.reason!.hidden = false;
    this.scheduleReposition();
  }

  done(): void {
    this.busy = false;
    this.setLoading(false);
    this.el.summarize!.hidden = true;
    this.el.regen!.title = t('ov_regenerate');
    this.el.regen!.setAttribute('aria-label', t('ov_regenerate'));
    this.el.regen!.hidden = !this.text;
    if (this.chatMode) {
      const last = this.turns[this.turns.length - 1];
      if (last?.role === 'assistant' && this.streamingTurn) {
        last.content = this.streamingTurn.textContent ?? last.content;
      }
      this.streamingTurn = null;
      this.renderChat();
      this.setComposerEnabled(true);
    } else if (this.text) {
      this.el.composer!.hidden = false;
      this.setComposerEnabled(true);
    }
    this.scheduleReposition();
  }

  working(): void {
    this.workingShown = true;
    this.el.status!.textContent = t('ov_working');
  }

  showError(code: ErrorCode, message: string, debug: string | undefined, _canSettings: boolean): void {
    this.busy = false;
    this.setLoading(false);
    this.debug = debug ?? '';
    const friendly = t(`err_${code}` as Parameters<typeof t>[0]) || message;
    this.el.error!.textContent = code === 'unknown' || code === 'bad_request' ? `${friendly} ${message}` : friendly;
    this.el.error!.hidden = false;
    this.el.regen!.title = t('ov_retry');
    this.el.regen!.setAttribute('aria-label', t('ov_retry'));
    this.el.regen!.hidden = false;
    this.el.summarize!.hidden = true;
    this.el.logs!.hidden = !this.debug;
    this.setComposerEnabled(true);
    this.scheduleReposition();
  }

  beginSummarize(): void {
    this.busy = true;
    this.chatMode = false;
    this.text = '';
    this.reasoning = '';
    this.turns = [];
    this.streamingTurn = null;
    this.el.body!.textContent = '';
    this.el.body!.classList.remove('sos-idle');
    this.el.error!.hidden = true;
    this.el.reasonBody!.textContent = '';
    this.el.reason!.hidden = true;
    this.closeFold();
    this.editingTurn = null;
    this.editingOriginal = '';
    this.el.chatLog!.textContent = '';
    this.el.composer!.hidden = true;
    this.el.summarize!.hidden = true;
    this.el.regen!.hidden = true;
    this.el.regen!.title = t('ov_regenerate');
    this.el.regen!.setAttribute('aria-label', t('ov_regenerate'));
    this.el.logs!.hidden = true;
    this.setLoading(true);
  }

  resetForRetry(): void {
    this.beginSummarize();
  }

  beginChat(question: string): void {
    this.busy = true;
    this.chatMode = true;
    this.editingTurn = null;
    this.editingOriginal = '';
    this.el.error!.hidden = true;
    this.el.composer!.hidden = false;
    this.turns.push({ role: 'user', content: question });
    this.turns.push({ role: 'assistant', content: '' });
    this.renderChat();
    this.setComposerEnabled(false);
    this.setLoading(true);
    (this.el.chatInput as HTMLTextAreaElement).value = '';
    this.scheduleReposition();
  }

  replaceChatFrom(index: number, question: string): void {
    this.turns = this.turns.slice(0, index);
    this.beginChat(question);
  }

  private appendChatDelta(value: string): void {
    const last = this.turns[this.turns.length - 1];
    if (!last || last.role !== 'assistant') return;
    last.content += value;
    if (this.streamingTurn) this.streamingTurn.textContent = last.content;
    const thread = this.el.thread as HTMLElement;
    thread.scrollTop = thread.scrollHeight;
    this.scheduleReposition();
  }

  private renderChat(): void {
    const log = this.el.chatLog as HTMLElement;
    log.textContent = '';
    this.streamingTurn = null;
    this.turns.forEach((turn, index) => {
      const row = document.createElement('div');
      row.className = `sos-turn sos-turn-${turn.role}`;
      const body = document.createElement('div');
      body.className = 'sos-turn-text';
      body.textContent = turn.content;
      if (turn.role === 'user') {
        const actions = document.createElement('div');
        actions.className = 'sos-turn-actions';
        const edit = document.createElement('button');
        edit.type = 'button';
        edit.className = 'sos-edit';
        edit.title = t('ov_chat_edit');
        edit.setAttribute('aria-label', t('ov_chat_edit'));
        edit.replaceChildren(glyph(editIcon));
        edit.addEventListener('pointerdown', (e) => e.preventDefault());
        edit.addEventListener('click', () => this.startEdit(index, body));
        actions.append(edit);
        const main = document.createElement('div');
        main.className = 'sos-turn-main';
        main.append(actions, body);
        row.append(main);
      } else {
        const main = document.createElement('div');
        main.className = 'sos-turn-main';
        main.append(body);
        if (!this.busy && turn.content) {
          const actions = document.createElement('div');
          actions.className = 'sos-turn-actions';
          const regen = document.createElement('button');
          regen.type = 'button';
          regen.className = 'sos-regen-icon';
          regen.title = t('ov_regenerate');
          regen.setAttribute('aria-label', t('ov_regenerate'));
          regen.replaceChildren(glyph(regenIcon));
          regen.addEventListener('click', () => this.regenerateReply(index));
          actions.append(regen);
          main.append(actions);
        }
        row.append(main);
        if (index === this.turns.length - 1) this.streamingTurn = body;
      }
      log.appendChild(row);
    });
    const thread = this.el.thread as HTMLElement;
    thread.scrollTop = thread.scrollHeight;
  }

  private startEdit(index: number, body: HTMLElement): void {
    if (this.busy) return;
    if (this.editingTurn && this.editingTurn !== body) this.cancelEdit();
    this.editingTurn = body;
    this.editingOriginal = this.turns[index]?.content ?? body.textContent ?? '';
    body.contentEditable = 'true';
    body.classList.add('sos-editing');
    body.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        body.removeEventListener('keydown', onKey);
        this.finishEdit(index, body);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        body.removeEventListener('keydown', onKey);
        this.cancelEdit();
      }
    };
    body.addEventListener('keydown', onKey);
    body.addEventListener(
      'blur',
      () => {
        body.removeEventListener('keydown', onKey);
        if (this.editingTurn === body) this.finishEdit(index, body);
      },
      { once: true },
    );
  }

  private finishEdit(index: number, body: HTMLElement): void {
    if (this.editingTurn !== body) return;
    const next = (body.textContent ?? '').trim();
    const original = this.editingOriginal;
    this.editingTurn = null;
    this.editingOriginal = '';
    body.contentEditable = 'false';
    body.classList.remove('sos-editing');
    if (!next || next === original) {
      body.textContent = original;
      return;
    }
    this.turns[index]!.content = next;
    body.textContent = next;
    this.cb.onChat(next, this.turns.slice(0, index));
  }

  private cancelEdit(): void {
    const body = this.editingTurn;
    if (!body) return;
    body.textContent = this.editingOriginal;
    body.contentEditable = 'false';
    body.classList.remove('sos-editing');
    this.editingTurn = null;
    this.editingOriginal = '';
  }

  private regenerateReply(index: number): void {
    if (this.busy) return;
    const user = this.turns[index - 1];
    if (!user || user.role !== 'user') return;
    this.cb.onChat(user.content, this.turns.slice(0, index - 1));
  }

  private submitChat(): void {
    if (this.busy || !this.text) return;
    const input = this.el.chatInput as HTMLTextAreaElement;
    const question = input.value.trim();
    if (!question) return;
    this.cb.onChat(question, this.getChatHistory());
  }

  private setComposerEnabled(on: boolean): void {
    (this.el.chatInput as HTMLTextAreaElement).disabled = !on;
    (this.el.chatSend as HTMLButtonElement).disabled = !on;
  }

  private async copyLogs(): Promise<void> {
    await this.writeClipboard(this.debug);
    this.flash(this.el.logs as HTMLElement, t('ov_logs_copied'), t('ov_copy_logs'));
  }

  private async writeClipboard(value: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        /* ignore */
      }
      ta.remove();
    }
  }

  private flash(btn: HTMLElement, on: string, off: string): void {
    btn.textContent = on;
    setTimeout(() => (btn.textContent = off), 1200);
  }

  private scheduleReposition(): void {
    if (this.rafPending) return;
    this.rafPending = true;
    requestAnimationFrame(() => {
      this.rafPending = false;
      this.reposition();
    });
  }

  private reposition(): void {
    const card = this.el.card as HTMLElement;
    const view = visibleViewport();
    card.style.maxWidth = `${Math.max(180, Math.round(view.width - 16))}px`;
    card.style.maxHeight = `${Math.max(200, Math.round(view.height * 0.78))}px`;
    if (this.dragged) {
      clampCard(this.host, card);
      return;
    }
    placeCard(this.host, card, this.rect, this.rect ? this.placeAbove : undefined);
  }

  private onResize(): void {
    this.reposition();
  }

  private onHeadPointerDown(e: PointerEvent): void {
    if (e.button !== 0 || e.composedPath().includes(this.el.close!)) return;
    this.dragged = true;
    this.dragOrigin = {
      x: e.clientX,
      y: e.clientY,
      left: parseFloat(this.host.style.left) || 0,
      top: parseFloat(this.host.style.top) || 0,
    };
    e.preventDefault();
    try {
      this.el.head!.setPointerCapture(e.pointerId);
    } catch {
      /* Some touch pointers cannot be captured; window listeners still drag. */
    }
    window.addEventListener('pointermove', this.onDragMove, true);
    window.addEventListener('pointerup', this.onDragEnd, true);
    window.addEventListener('pointercancel', this.onDragEnd, true);
  }

  private onDragMove(e: PointerEvent): void {
    if (!this.dragOrigin) return;
    this.host.style.left = `${this.dragOrigin.left + (e.clientX - this.dragOrigin.x)}px`;
    this.host.style.top = `${this.dragOrigin.top + (e.clientY - this.dragOrigin.y)}px`;
    clampCard(this.host, this.el.card as HTMLElement);
  }

  private onDragEnd(): void {
    this.dragOrigin = null;
    window.removeEventListener('pointermove', this.onDragMove, true);
    window.removeEventListener('pointerup', this.onDragEnd, true);
    window.removeEventListener('pointercancel', this.onDragEnd, true);
  }

  private onResizePointerDown(e: PointerEvent, corner: string): void {
    if (e.button !== 0) return;
    const card = this.el.card as HTMLElement;
    this.dragged = true;
    this.resizeOrigin = {
      x: e.clientX,
      y: e.clientY,
      left: parseFloat(this.host.style.left) || 0,
      top: parseFloat(this.host.style.top) || 0,
      width: card.offsetWidth,
      height: card.offsetHeight,
      corner,
    };
    e.preventDefault();
    e.stopPropagation();
    window.addEventListener('pointermove', this.onResizeMove, true);
    window.addEventListener('pointerup', this.onResizeEnd, true);
    window.addEventListener('pointercancel', this.onResizeEnd, true);
  }

  private onResizeMove(e: PointerEvent): void {
    const origin = this.resizeOrigin;
    if (!origin) return;
    const card = this.el.card as HTMLElement;
    const dx = e.clientX - origin.x;
    const dy = e.clientY - origin.y;
    const minW = 280;
    const minH = 180;
    const maxW = window.innerWidth - 16;
    const maxH = window.innerHeight - 16;
    let width = origin.width;
    let height = origin.height;
    let left = origin.left;
    let top = origin.top;
    if (origin.corner.includes('e')) width = origin.width + dx;
    if (origin.corner.includes('s')) height = origin.height + dy;
    if (origin.corner.includes('w')) {
      width = origin.width - dx;
      left = origin.left + dx;
    }
    if (origin.corner.includes('n')) {
      height = origin.height - dy;
      top = origin.top + dy;
    }
    width = Math.min(maxW, Math.max(minW, width));
    height = Math.min(maxH, Math.max(minH, height));
    if (origin.corner.includes('w')) left = origin.left + (origin.width - width);
    if (origin.corner.includes('n')) top = origin.top + (origin.height - height);
    card.style.width = `${Math.round(width)}px`;
    card.style.height = `${Math.round(height)}px`;
    card.style.maxHeight = 'none';
    this.host.style.left = `${Math.round(left)}px`;
    this.host.style.top = `${Math.round(top)}px`;
    clampCard(this.host, card);
  }

  private onResizeEnd(): void {
    this.resizeOrigin = null;
    window.removeEventListener('pointermove', this.onResizeMove, true);
    window.removeEventListener('pointerup', this.onResizeEnd, true);
    window.removeEventListener('pointercancel', this.onResizeEnd, true);
  }

  private onKeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      if (this.editingTurn) {
        this.cancelEdit();
        return;
      }
      this.cb.onClose();
    }
  }

  private onDocMouseDown(e: Event): void {
    // The tap that opened the card can still deliver a trailing pointer event on mobile.
    if (Date.now() - this.openedAt < 450) return;
    if (!e.composedPath().includes(this.host)) this.cb.onClose();
  }

  destroy(): void {
    document.removeEventListener('keydown', this.onKeydown, true);
    window.removeEventListener('resize', this.onResize, true);
    window.visualViewport?.removeEventListener('resize', this.onResize);
    window.visualViewport?.removeEventListener('scroll', this.onResize);
    window.removeEventListener('pointerdown', this.onDocMouseDown, true);
    this.onDragEnd();
    this.onResizeEnd();
    this.host.remove();
  }
}
