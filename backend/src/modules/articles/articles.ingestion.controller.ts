import type { Response } from 'express';

import { asyncHandler } from '../../shared/utils/async-handler';
import { sendSuccess } from '../../shared/utils/response';
import { articlesIngestionService } from './articles.ingestion.service';
import type { IngestionRunInput, UrlPreviewInput } from './articles.ingestion.validation';

function body<T>(res: Response): T {
  return res.locals.body as T;
}

export const runArticleIngestion = asyncHandler(async (_req, res) => {
  sendSuccess(res, await articlesIngestionService.run(body<IngestionRunInput>(res)));
});

export const listArticleSourceHealth = asyncHandler(async (_req, res) => {
  sendSuccess(res, await articlesIngestionService.listSourceHealth());
});

export const previewArticleUrl = asyncHandler(async (_req, res) => {
  sendSuccess(res, await articlesIngestionService.preview(body<UrlPreviewInput>(res).url));
});
