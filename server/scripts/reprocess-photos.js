// CLI: `npm run photos:reprocess -w server` checks the photos that were stored before the server cleaned them itself,
// and with `-- --yes` writes them again without hidden details, and fills in how much room each photo takes (for
// STORAGE_QUOTA_MB). Make a backup first (`npm run backup -w server`).
import { sequelize } from '../src/config/database.js';
import { photoService } from '../src/services/photo.service.js';

const write = process.argv.includes('--yes') && !process.argv.includes('--dry-run');

const { cleaned, unchanged, unmeasured, failed } = await photoService.cleanStored({ write });
console.log(`${write ? 'Cleaned' : 'To clean'}: ${cleaned}`);
console.log(`Already clean: ${unchanged}`);
console.log(`${write ? 'Size filled in' : 'Size to fill in'}: ${unmeasured}`);
console.log(`Failed, left as they are: ${failed.length}${failed.length ? ` (${failed.join(', ')})` : ''}`);
if (!write && (cleaned || unmeasured)) console.log('Nothing was changed. Make a backup, then run again with: -- --yes');
await sequelize.close();
