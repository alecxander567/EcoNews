import { Router } from 'express';

import { getHealth, getLiveness, getMetrics, getReadiness } from './health.controller';

export const healthRouter = Router();

healthRouter.get('/live', getLiveness);
healthRouter.get('/ready', getReadiness);
healthRouter.get('/metrics', getMetrics);
healthRouter.get('/', getHealth);
