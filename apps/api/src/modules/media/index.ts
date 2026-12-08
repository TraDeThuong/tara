import './media.openapi.js';
import { registerMaintenanceTask } from '../../shared/jobs/maintenance.js';
import { registerMediaLifecycleHooks } from '../portfolio/media-attachment.js';
import {
  cleanupStalePendingMedia,
  deleteMediaObjects,
  verifyPendingMediaUpload,
} from './media.service.js';

registerMediaLifecycleHooks({
  verifyPendingMedia: verifyPendingMediaUpload,
  deleteMediaObjects,
});

registerMaintenanceTask('cleanupStalePendingMedia', cleanupStalePendingMedia);

export { mediaRouter } from './media.routes.js';
export { getStorageProvider, R2StorageProvider, type StorageProvider } from './storage.provider.js';
