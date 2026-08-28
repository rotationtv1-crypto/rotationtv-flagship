import { inngest } from '../client';
import { createClient } from '@supabase/supabase-js';
import { LedgerEngine } from '@rotationtv/ledger';

export const processGiftTransaction = inngest.createFunction(
  { id: 'process-gift-transaction', retries: 3 },
  { event: 'gift/sent' },
  async ({ event, step }) => {
    const { senderId, receiverId, giftId, streamId, quantity, coinCost, diamondValue } = event.data;

    const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!);
    const ledger = new LedgerEngine(db);

    // Step 1: Debit sender
    await step.run('debit-sender', async () => {
      const { data: wallet } = await db.from('wallets').select('id').eq('user_id', senderId).single();
      if (!wallet) throw new Error('Sender wallet not found');

      await ledger.recordEntry({
        walletId: wallet.id,
        entryType: 'debit',
        category: 'gift_sent',
        amount: coinCost,
        currency: 'coins',
        referenceType: 'gift_transaction',
        idempotencyKey: `gift_debit_${event.data.transactionId}`,
      });

      await db.from('wallets').update({
        balance_coins: db.rpc('decrement', { amount: coinCost }),
      }).eq('id', wallet.id);
    });

    // Step 2: Credit receiver (with split)
    const split = await step.run('credit-receiver', async () => {
      const { data: wallet } = await db.from('wallets').select('id').eq('user_id', receiverId).single();
      if (!wallet) throw new Error('Receiver wallet not found');

      const { data: feeConfig } = await db.from('fee_configurations').select('*').eq('name', 'default').single();
      const creatorAmount = Math.floor(diamondValue * Number(feeConfig?.creator_rate || 0.6));

      await ledger.recordEntry({
        walletId: wallet.id,
        entryType: 'credit',
        category: 'gift_received',
        amount: creatorAmount,
        currency: 'diamonds',
        referenceType: 'gift_transaction',
        idempotencyKey: `gift_credit_${event.data.transactionId}`,
      });

      return { creatorAmount };
    });

    // Step 3: Update stream stats
    if (streamId) {
      await step.run('update-stream', async () => {
        await db.rpc('increment_stream_gifts', { p_stream_id: streamId, p_value: diamondValue });
      });
    }

    return { success: true, split };
  }
);
