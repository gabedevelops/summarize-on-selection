// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vova Orig

import { t } from '../../shared/i18n';
import type { ChatTurn } from '../../providers/types';
import type { ErrorCode } from '../../shared/messages';
import { OVERLAY_CSS, applyStyles } from './styles';
import { clampCard, placeCard, shouldPlaceAbove } from './position';
import { renderMarkdown } from './markdown';

export interface OverlayCallbacks {
  onClose: () => void;
  onSummarize: () => void;
  onRegenerate: () => void;
  onChat: (question: string, history: ChatTurn[]) => void;
  onOpenSettings: () => void;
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
      <div class="sos-body" aria-live="polite"></div>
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
      <button class="sos-btn primary sos-summarize" type="button"></button>
      <button class="sos-btn sos-copy" type="button"></button>
      <button class="sos-btn sos-regen" type="button" hidden></button>
      <span class="sos-grow"></span>
      <button class="sos-btn sos-settings" type="button" hidden></button>
      <button class="sos-btn sos-logs" type="button" hidden></button>
    </div>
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
  private dragOrigin: { x: number; y: number; left: number; top: number } | null = null;
  private openFold: 'source' | 'reason' | null = null;
  private busy = false;
  private chatMode = false;
  private turns: ChatTurn[] = [];
  private streamingTurn: HTMLElement | null = null;
  private editingTurn: HTMLElement | null = null;
  private editingOriginal = '';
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
      copy: q('.sos-copy'),
      regen: q('.sos-regen'),
      settings: q('.sos-settings'),
      logs: q('.sos-logs'),
      close: q('.sos-close'),
    };

    this.el.title!.textContent = t('ov_title');
    this.el.reasonSummary!.textContent = t('ov_reasoning');
    this.el.sourceSummary!.textContent = t('ov_source');
    this.el.summarize!.textContent = t('ov_summarize');
    this.el.copy!.textContent = t('ov_copy');
    this.el.regen!.textContent = t('ov_regenerate');
    this.el.settings!.textContent = t('ov_open_settings');
    this.el.logs!.textContent = t('ov_copy_logs');
    this.el.close!.title = t('ov_close');
    this.el.chatSend!.innerHTML =
      '<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M1.2 1.1v11.8L11.2 7z" fill="currentColor"/></svg>';
    this.el.chatSend!.title = t('ov_chat_send');
    this.el.chatSend!.setAttribute('aria-label', t('ov_chat_send'));
    (this.el.chatInput as HTMLTextAreaElement).placeholder = t('ov_chat_placeholder');

    this.el.close!.addEventListener('click', () => this.cb.onClose());
    this.el.summarize!.addEventListener('click', () => this.cb.onSummarize());
    this.el.regen!.addEventListener('click', () => this.cb.onRegenerate());
    this.el.settings!.addEventListener('click', () => this.cb.onOpenSettings());
    this.el.copy!.addEventListener('click', () => this.copyText());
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
    this.el.head!.addEventListener('pointerdown', (e) => this.onHeadPointerDown(e as PointerEvent));
  }

  mount(rect: DOMRect | null): void {
    this.rect = rect;
    if (rect) this.placeAbove = shouldPlaceAbove(rect, Math.min(window.innerHeight * 0.7, 640));
    document.addEventListener('keydown', this.onKeydown, true);
    window.addEventListener('resize', this.onResize, true);
    window.addEventListener('pointerdown', this.onDocMouseDown, true);
    (document.fullscreenElement ?? document.documentElement).appendChild(this.host);
    this.showIdle();
    this.reposition();
    this.el.card!.focus({ preventScroll: true });
  }

  private showIdle(): void {
    this.busy = false;
    this.chatMode = false;
    this.el.body!.textContent = t('ov_ready');
    this.el.body!.classList.add('sos-idle');
    this.el.summarize!.hidden = false;
    this.el.regen!.hidden = true;
    this.el.copy!.hidden = true;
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
    this.el.regen!.hidden = false;
    this.el.copy!.hidden = !this.text;
    if (this.chatMode) {
      const last = this.turns[this.turns.length - 1];
      if (last?.role === 'assistant' && this.streamingTurn) {
        last.content = this.streamingTurn.textContent ?? last.content;
      }
      this.streamingTurn = null;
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

  showError(code: ErrorCode, message: string, debug: string | undefined, canSettings: boolean): void {
    this.busy = false;
    this.setLoading(false);
    this.debug = debug ?? '';
    const friendly = t(`err_${code}` as Parameters<typeof t>[0]) || message;
    this.el.error!.textContent = code === 'unknown' || code === 'bad_request' ? `${friendly} ${message}` : friendly;
    this.el.error!.hidden = false;
    this.el.regen!.textContent = t('ov_retry');
    this.el.regen!.hidden = false;
    this.el.summarize!.hidden = true;
    this.el.settings!.hidden = !canSettings;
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
    this.el.copy!.hidden = true;
    this.el.regen!.textContent = t('ov_regenerate');
    this.el.logs!.hidden = true;
    this.el.settings!.hidden = true;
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
        edit.innerHTML =
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16.5V20h3.5L18.8 8.7l-3.5-3.5L4 16.5zm14.7-9.8a1 1 0 0 0 0-1.4l-1.9-1.9a1 1 0 0 0-1.4 0l-1.5 1.5 3.5 3.5 1.3-1.7z" fill="currentColor"/></svg>';
        edit.addEventListener('pointerdown', (e) => e.preventDefault());
        edit.addEventListener('click', () => this.startEdit(index, body));
        actions.append(edit);
        row.append(body, actions);
      } else {
        row.append(body);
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

  private async copyText(): Promise<void> {
    await this.writeClipboard(this.text);
    this.flash(this.el.copy as HTMLElement, t('ov_copied'), t('ov_copy'));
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
    if (this.dragged) {
      clampCard(this.host, this.el.card as HTMLElement);
      return;
    }
    placeCard(this.host, this.el.card as HTMLElement, this.rect, this.rect ? this.placeAbove : undefined);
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
    if (!e.composedPath().includes(this.host)) this.cb.onClose();
  }

  destroy(): void {
    document.removeEventListener('keydown', this.onKeydown, true);
    window.removeEventListener('resize', this.onResize, true);
    window.removeEventListener('pointerdown', this.onDocMouseDown, true);
    this.onDragEnd();
    this.host.remove();
  }
}
