import './career-ai.openapi.js';
import { onPortfolioPublishedChange } from '../../shared/events/portfolio-events.js';
import { scheduleProfileDigestRefresh } from './analysis/index.js';

onPortfolioPublishedChange((ownerId) => {
  scheduleProfileDigestRefresh(ownerId);
});

export { adminCareerAiRouter } from './career-ai.routes.js';
