import { inngest } from '../client';
import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';

export const processWithdrawal = inngest.createFunction(
  { id: 'process-withdrawal', retries: 2 },
  { event: 'withdrawal/requested' },
  async ({ event, step }) => {
    const { userId, withdrawalId, diamonds, amountUsd } = event.data;
    const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!);
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2024-06-20' });

    // Step 1: Hold diamonds
    await step.run('hold-diamonds', async () => {
      await db.from('wallets').update({
        held_amount: db.rpc('increment', { amount: diamonds }),
        balance_diamonds: db.rpc('decrement', { amount: diamonds }),
      }).eq('user_id', userId);
    });

    // Step 2: Get connected account
    const account = await step.run('get-connect-account', async () => {
      const { data } = await db.from('stripe_connect_accounts')
        .select('stripe_account_id')
        .eq('user_id', userId)
        .eq('connect_status', 'active')
        .single();
      if (!data) throw new Error('No active Stripe Connect account');
      return data;
    });

    // Step 3: Create transfer (Separate Charges and Transfers)
    const transfer = await step.run('create-transfer', async () => {
      return stripe.transfers.create({
        amount: amountUsd,
        currency: 'usd',
        destination: account.stripe_account_id,
        metadata: { withdrawal_id: withdrawalId, platform: 'rotationtv' },
      });
    });

    // Step 4: Update withdrawal status
    await step.run('update-status', async () => {
      await db.from('withdrawals').update({
        stripe_transfer_id: transfer.id,
        status: 'processing',
      }).eq('id', withdrawalId);
    });

    return { success: true, transferId: transfer.id };
  }
);
