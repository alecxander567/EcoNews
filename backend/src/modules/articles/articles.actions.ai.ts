import { getAiTextGenerator, type AiGroundedResult } from '../../infrastructure/ai';

/** Categories that describe everyday environmental issues citizens can act on. */
const CITIZEN_ACTION_CATEGORY_SLUGS = new Set([
  'community',
  'climate',
  'sustainability',
  'energy',
  'wildlife',
]);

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

const CATEGORY_FALLBACK_ACTIONS: Record<string, string> = {
  community:
    'As a citizen, you can join local clean-ups, support neighbors who are organizing, and share verified updates with your barangay.',
  climate:
    'As a citizen, you can reduce household energy use, prepare for extreme weather, and support local tree-planting or drainage efforts.',
  sustainability:
    'As a citizen, you can cut single-use waste, segregate and compost properly, and support local reuse or recycling initiatives.',
  energy:
    'As a citizen, you can save electricity at home, choose efficient appliances, and support community renewable-energy efforts.',
  wildlife:
    'As a citizen, you can protect nearby habitats, avoid disturbing wildlife, and join local conservation or coastal clean-up activities.',
};

function isCitizenActionTopic(categories: ArticleActionContext['categories']): boolean {
  return categories.some((category) => CITIZEN_ACTION_CATEGORY_SLUGS.has(category.slug));
}

function fallbackActionFor(categories: ArticleActionContext['categories']): string {
  const matchingCategory = categories.find((category) =>
    CITIZEN_ACTION_CATEGORY_SLUGS.has(category.slug),
  );

  return (
    (matchingCategory && CATEGORY_FALLBACK_ACTIONS[matchingCategory.slug]) ??
    'As a citizen, you can stay informed, share verified updates with your neighbors, and support local environmental efforts.'
  );
}

/**
 * Deterministic text used when the AI provider is unavailable or returns an
 * unusable response. Environmental stories combine the article's own summary
 * with category-specific guidance so every article still gets a distinct note;
 * other stories show the supplied summary instead of inventing one.
 */
export function buildFallbackArticleAction(context: ArticleActionContext): string {
  const suppliedSummary = context.summary?.trim() || context.excerpt?.trim();

  if (isCitizenActionTopic(context.categories)) {
    return [
      suppliedSummary ? clipToCompleteSentences(suppliedSummary, 280) : '',
      fallbackActionFor(context.categories),
    ]
      .filter(Boolean)
      .join(' ');
  }

  const completeSummary = suppliedSummary ? clipToCompleteSentences(suppliedSummary, 360) : '';

  return completeSummary || 'A short summary is not available for this story right now.';
}

export function buildArticleActionPrompt(context: ArticleActionContext): string {
  const categoryNames = context.categories.map((category) => category.name).join(', ');
  const summary = context.summary ? clip(context.summary, MAX_CONTEXT_LENGTH) : 'Not available.';
  const excerpt = context.excerpt ? clip(context.excerpt, MAX_CONTEXT_LENGTH) : 'Not available.';

  return [
    'You write the "What can you do?" note for EcoNews, a news app for residents of the Philippines.',
    `Article title: ${context.title}`,
    `Summary: ${summary}`,
    `Excerpt: ${excerpt}`,
    `Categories: ${categoryNames || 'Not available.'}`,
    'Decide whether this article is about the environment, climate, weather, pollution, waste, energy, wildlife, or community environmental action.',
    'If it is environmental: use Google Search to research the specific responses already underway. Name the concrete project, program, policy, law, or initiative and who is running it — a government agency, local government unit, NGO, community group, scientist, or company. Cover all types of actors, not only the government. Then give 1-2 specific, safe actions the reader can take. Do not invent project names, agencies, laws, dates, budgets, or statistics. If you cannot verify a specific project, say so plainly and give general guidance. Make the note clearly about this article, not a generic environmental message.',
    'If it is not environmental (for example entertainment, sports, celebrity, lifestyle, business, or general politics): do not give environmental advice and do not mention government projects. Write a clear, neutral 2-3 sentence summary of the article instead.',
    'Use 3-5 sentences and at most 120 words. Be specific and concrete.',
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
 * Researches and writes the note. Token-limit failures are surfaced separately
 * so the API can return a clear message instead of silently substituting text.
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
