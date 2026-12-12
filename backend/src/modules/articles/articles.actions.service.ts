import { HttpError } from '../../shared/errors/http-error';
import { articlesRepository } from './articles.repository';
import { buildFallbackArticleAction, generateArticleAction } from './articles.actions.ai';
import type { ArticleActionDto } from './articles.types';

export const articleActionsService = {
  /** Returns the AI-written "About this article" summary for one published article. */
  async getAction(articleId: string): Promise<ArticleActionDto> {
    const context = await articlesRepository.findActionContext(articleId);

    if (!context) {
      throw new HttpError(404, 'Article not found.', 'ARTICLE_NOT_FOUND');
    }

    // A stored note is authoritative, so the same article never changes text.
    if (context.actionNote) {
      return { text: context.actionNote, sources: context.actionSources };
    }

    const generated = await generateArticleAction(context);

    if (generated.status === 'failure' && generated.reason === 'max_tokens') {
      throw new HttpError(503, 'Oops! Something went wrong. Please try again.', 'AI_OUT_OF_TOKENS');
    }

    // Fallbacks are deterministic and stay unpersisted so a recovered AI can
    // replace them later with a researched note.
    if (generated.status === 'failure') {
      return { text: buildFallbackArticleAction(context), sources: [] };
    }

    await articlesRepository.saveActionNoteIfEmpty(articleId, generated.text, generated.sources);

    // A concurrent request may have stored its note first; return that canonical one.
    return (
      (await articlesRepository.findActionNote(articleId)) ?? {
        text: generated.text,
        sources: generated.sources,
      }
    );
  },
};
