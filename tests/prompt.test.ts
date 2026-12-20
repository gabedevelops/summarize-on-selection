// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vova Orig

import { describe, it, expect } from 'vitest';
import { buildChatPrompts, buildPrompts } from '../src/shared/prompt';

describe('buildPrompts', () => {
  it('wraps the text and enforces auto language + strong compression', () => {
    const { system, user } = buildPrompts({
      text: 'hello world',
      compression: 'strong',
      responseLanguage: 'auto',
    });
    expect(user).toContain('<text>\nhello world\n</text>');
    expect(system).toContain('STRICTLY in that same language');
    expect(system).toContain('Aggressively compress');
  });

  it('enforces Russian output and weak compression', () => {
    const { system } = buildPrompts({
      text: 't',
      compression: 'weak',
      responseLanguage: 'russian',
    });
    expect(system).toContain('STRICTLY in Russian');
    expect(system).toContain('40–60%');
  });

  it('medium compression mentions bullet points', () => {
    const { system } = buildPrompts({ text: 't', compression: 'medium', responseLanguage: 'english' });
    expect(system).toContain('STRICTLY in English');
    expect(system).toContain('bullet points');
  });
});

describe('buildChatPrompts', () => {
  it('grounds the follow-up in the source, summary, and prior turns', () => {
    const { system, history } = buildChatPrompts({
      source: 'The fox jumped.',
      summary: 'A fox jumped.',
      question: 'Who jumped?',
      history: [{ role: 'user', content: 'Was it a dog?' }, { role: 'assistant', content: 'No.' }],
      responseLanguage: 'english',
    });
    expect(system).toContain('follow-up questions');
    expect(history?.[0]?.content).toContain('The fox jumped.');
    expect(history?.[1]).toEqual({ role: 'assistant', content: 'A fox jumped.' });
    expect(history?.at(-1)).toEqual({ role: 'user', content: 'Who jumped?' });
  });
});
