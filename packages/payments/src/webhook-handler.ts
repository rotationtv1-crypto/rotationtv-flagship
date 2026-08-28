import Stripe from 'stripe';
import type { SupabaseClient } from '@supabase/supabase-js';

export class WebhookHandler {
  private stripe: Stripe;

  constructor(secretKey: string, private readonly db: SupabaseClient) {
    this.stripe = new Stripe(secretKey, { apiVersion: '2024-06-20' });
  }

  /**
   * Verify and process Stripe webhook
   */
  async handleWebhook(payload: string | Buffer, signature: string, webhookSecret: string): Promise<{ handled: boolean; type: string }> {
    const event = this.stripe.webhooks.constructEvent(payload, signature, webhookSecret);

    // Store raw event
    await this.db.from('webhook_events').insert({
      provider: 'stripe',
      event_type: event.type,
      event_id: event.id,
      payload: event.data,
    });

    switch (event.type) {
      case 'payment_intent.succeeded':
        await this.handlePaymentSuccess(event.data.object as Stripe.PaymentIntent);
        break;
      case 'payment_intent.payment_failed':
        await this.handlePaymentFailed(event.data.object as Stripe.PaymentIntent);
        break;
      case 'account.updated':
        await this.handleAccountUpdated(event.data.object as Stripe.Account);
        break;
      case 'transfer.created':
        await this.handleTransferCreated(event.data.object as Stripe.Transfer);
        break;
      case 'payout.paid':
        await this.handlePayoutPaid(event.data.object as Stripe.Payout);
        break;
      default:
        return { handled: false, type: event.type };
    }

    // Mark as processed
    await this.db.from('webhook_events')
      .update({ processed: true, processed_at: new Date().toISOString() })
      .eq('event_id', event.id);

    return { handled: true, type: event.type };
  }

  private async handlePaymentSuccess(pi: Stripe.PaymentIntent): Promise<void> {
    await this.db.from('payment_transactions').update({
      status: 'completed',
      stripe_charge_id: pi.latest_charge as string,
    }).eq('stripe_payment_intent_id', pi.id);
  }

  private async handlePaymentFailed(pi: Stripe.PaymentIntent): Promise<void> {
    await this.db.from('payment_transactions').update({
      status: 'failed',
      failure_reason: pi.last_payment_error?.message || 'Unknown error',
    }).eq('stripe_payment_intent_id', pi.id);
  }

  private async handleAccountUpdated(account: Stripe.Account): Promise<void> {
    let status = 'onboarding';
    if (account.charges_enabled && account.payouts_enabled) status = 'active';
    else if (account.details_submitted) status = 'pending_verification';

    await this.db.from('stripe_connect_accounts').update({
      connect_status: status,
      charges_enabled: account.charges_enabled,
      payouts_enabled: account.payouts_enabled,
      details_submitted: account.details_submitted ?? false,
    }).eq('stripe_account_id', account.id);
  }

  private async handleTransferCreated(transfer: Stripe.Transfer): Promise<void> {
    if (transfer.metadata.withdrawal_id) {
      await this.db.from('withdrawals').update({
        stripe_transfer_id: transfer.id,
        status: 'processing',
      }).eq('id', transfer.metadata.withdrawal_id);
    }
  }

  private async handlePayoutPaid(payout: Stripe.Payout): Promise<void> {
    // Update related withdrawals to completed
    if (payout.metadata?.withdrawal_id) {
      await this.db.from('withdrawals').update({
        stripe_payout_id: payout.id,
        status: 'completed',
        processed_at: new Date().toISOString(),
      }).eq('id', payout.metadata.withdrawal_id);
    }
  }
}
