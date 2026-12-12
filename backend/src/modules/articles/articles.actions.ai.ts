import { getAiTextGenerator, type AiGroundedResult } from '../../infrastructure/ai';

const MAX_NOTE_LENGTH = 1_200;
const MAX_CONTEXT_LENGTH = 2_000;

export interface ArticleActionContext {
  title: string;
  summary: string | null;
  excerpt: string | null;
  categories: Array<{ name: string; slug: string }>;
}

function clip(value: string, maxLength: number): string {
  const trimmed = value.trim();
  return trimmed.length <= maxLength ? trimmed : `${trimmed.slice(0, maxLength - 1)}…`;
}

const SENTENCE_END_PATTERN = /[.!?](?:["'”’)\]]+)?(?=\s|$)/g;

/** Keeps everything up to the last complete sentence, dropping a cut-off tail. */
function trimToCompleteSentences(value: string): string {
  const trimmed = value.trim();
  let end = -1;

  for (const match of trimmed.matchAll(SENTENCE_END_PATTERN)) {
    end = (match.index ?? 0) + match[0].length;
  }

  return end >= 0 ? trimmed.slice(0, end).trim() : '';
}

/**
 * Clips source text to a length budget without leaving a half-finished
 * sentence behind. Truncated provider text returns an empty string.
 */
function clipToCompleteSentences(value: string, maxLength: number): string {
  const trimmed = value.trim();
  return trimToCompleteSentences(trimmed.slice(0, maxLength));
}

/**
 * Deterministic text used when the AI provider is unavailable or returns an
 * unusable response. It shows the article's own summary instead of inventing
 * one, and never adds advice or a call to action.
 */
export function buildFallbackArticleAction(context: ArticleActionContext): string {
  const suppliedSummary = context.summary?.trim() || context.excerpt?.trim();
  const completeSummary = suppliedSummary ? clipToCompleteSentences(suppliedSummary, 360) : '';

  return completeSummary || 'A short summary is not available for this story right now.';
}

export function buildArticleActionPrompt(context: ArticleActionContext): string {
  const categoryNames = context.categories.map((category) => category.name).join(', ');
  const summary = context.summary ? clip(context.summary, MAX_CONTEXT_LENGTH) : 'Not available.';
  const excerpt = context.excerpt ? clip(context.excerpt, MAX_CONTEXT_LENGTH) : 'Not available.';

  return [
    'You write the "About this article" note for EcoNews, a news app for residents of the Philippines.',
    `Article title: ${context.title}`,
    `Summary: ${summary}`,
    `Excerpt: ${excerpt}`,
    `Categories: ${categoryNames || 'Not available.'}`,
    'Write a clear, neutral summary of the article in 2-3 sentences.',
    'Use only the title, summary, excerpt, and categories provided. Do not search the web, and do not add facts, names, numbers, or events that are not in the provided text.',
    'Do not give advice, do not suggest actions, and do not address the reader. Never write phrases like "as a citizen" or "you can".',
    'The summary and excerpt may be cut off mid-sentence. Never continue or complete cut-off text, and stop at a complete sentence instead of writing a half-finished one.',
    'Do not mention EcoNews, do not ask the reader to follow EcoNews, and do not add a closing promotional line.',
    'Return plain text only. No JSON, no markdown fences, no headings, and no extra commentary.',
  ].join('\n');
}

/**
 * Normalizes the model's plain-text response, returning null when unusable.
 * A response cut off mid-sentence is trimmed back to its last complete
 * sentence so incomplete notes are never stored or shown.
 */
export function parseArticleAction(text: string): string | null {
  const normalized = text.replace(/\s+/g, ' ').trim();

  if (!normalized) {
    return null;
  }

  const bounded =
    normalized.length > MAX_NOTE_LENGTH
      ? trimToCompleteSentences(normalized.slice(0, MAX_NOTE_LENGTH))
      : trimToCompleteSentences(normalized);

  if (bounded.length < 20 || bounded.length > MAX_NOTE_LENGTH) {
    return null;
  }

  return bounded;
}

/**
 * Writes the note. Token-limit failures are surfaced separately so the API can
 * return a clear message instead of silently substituting text.
 */
export async function generateArticleAction(
  context: ArticleActionContext,
): Promise<AiGroundedResult> {
  const generator = getAiTextGenerator();

  if (!generator.isConfigured()) {
    return { status: 'failure', reason: 'not_configured' };
  }

  const result = await generator.generateGroundedText({
    prompt: buildArticleActionPrompt(context),
    temperature: 0.4,
    maxOutputTokens: 1_200,
  });

  if (result.status === 'failure') {
    return result;
  }

  const text = parseArticleAction(result.text);

  return text
    ? { status: 'success', text, sources: result.sources }
    : { status: 'failure', reason: 'provider_error' };
}
