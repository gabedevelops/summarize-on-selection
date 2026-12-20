// SPDX-License-Identifier: Apache-2.0

import { describe, it, expect, vi } from 'vitest';

vi.mock('../src/lib/polyfill', () => ({
  browser: { runtime: { getManifest: () => ({ version: '2.3.0' }) } },
}));

import { createLogger, getLogText, redact } from '../src/shared/debuglog';

describe('redact', () => {
  it('masks bearer tokens and common API key shapes', () => {
    expect(redact('Authorization: Bearer sk-live-SECRETVALUE')).not.toContain('SECRETVALUE');
    expect(redact('bad key sk-ant-api03-SECRETVALUE')).not.toContain('SECRETVALUE');
    expect(redact('google AIzaSySECRETVALUE123')).not.toContain('SECRETVALUE');
    expect(redact('xai-SECRETVALUE')).not.toContain('SECRETVALUE');
    expect(redact('https://example.test/?api_key=SECRETVALUE')).not.toContain('SECRETVALUE');
    expect(redact('{"x-api-key":"SECRETVALUE"}')).not.toContain('SECRETVALUE');
  });
});

describe('createLogger', () => {
  it('never stores raw API keys in the copyable debug log', () => {
    const log = createLogger('test');
    log('request openai/gpt', 'https://api.openai.com/v1/chat/completions');
    log('error auth', 'Incorrect API key provided: sk-live-SECRETVALUE');
    const text = getLogText();
    expect(text).not.toContain('SECRETVALUE');
    expect(text).toContain('***');
  });
});
