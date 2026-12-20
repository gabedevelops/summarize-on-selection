// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vova Orig

import type { ChatTurn, SummarizeRequest } from './types';

/** Conversation turns after the system prompt. Summaries stay a single user turn. */
export function conversationTurns(req: SummarizeRequest): ChatTurn[] {
  if (req.history?.length) return req.history;
  return [{ role: 'user', content: req.user }];
}
