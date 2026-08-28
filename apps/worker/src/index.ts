import express from 'express';
import { serve } from 'inngest/express';
import { inngest } from './client';
import { processGiftTransaction } from './functions/process-gift';
import { processWithdrawal } from './functions/process-withdrawal';
import { rollupDailyAnalytics } from './functions/daily-analytics';
import { syncStripeAccount } from './functions/sync-stripe';
import { processAutomationEvent } from './functions/automation-processor';

const app = express();
app.use(express.json());

// Inngest handler
app.use('/api/inngest', serve({
  client: inngest,
  functions: [
    processGiftTransaction,
    processWithdrawal,
    rollupDailyAnalytics,
    syncStripeAccount,
    processAutomationEvent,
  ],
}));

// Health check
app.get('/health', (_, res) => res.json({ status: 'ok', service: 'rotationtv-worker' }));

const port = process.env.PORT || 3001;
app.listen(port, () => console.log(`Worker running on port ${port}`));
