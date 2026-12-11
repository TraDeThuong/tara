import './insights.openapi.js';
import { onPortfolioPublishedChange } from '../../shared/events/portfolio-events.js';
import { insightsScheduler } from './insights-scheduler.js';

onPortfolioPublishedChange((ownerId) => {
  insightsScheduler.scheduleAutoRefresh(ownerId);
});

export { adminInsightsRouter } from './insights.routes.js';
