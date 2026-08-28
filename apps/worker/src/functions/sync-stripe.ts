import { inngest } from '../client';
import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';

export const syncStripeAccount = inngest.createFunction(
  { id: 'sync-stripe-account' },
  { event: 'stripe/account.updated' },
  async ({ event, step }) => {
    const { accountId } = event.data;
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2024-06-20' });
    const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!);

    await step.run('sync-account', async () => {
      const account = await stripe.accounts.retrieve(accountId);
      let status = 'onboarding';
      if (account.charges_enabled && account.payouts_enabled) status = 'active';
      else if (account.details_submitted) status = 'pending_verification';

      await db.from('stripe_connect_accounts').update({
        connect_status: status,
        charges_enabled: account.charges_enabled,
        payouts_enabled: account.payouts_enabled,
        details_submitted: account.details_submitted ?? false,
      }).eq('stripe_account_id', accountId);
    });
  }
);
