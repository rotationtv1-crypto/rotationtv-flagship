import Stripe from 'stripe';
import type { SupabaseClient } from '@supabase/supabase-js';
import { LedgerEngine } from '@rotationtv/ledger';

/**
 * PaymentService handles coin purchases (viewer-facing charges)
 * Uses "Separate Charges and Transfers" - charges go to platform account
 */
export class PaymentService {
  private stripe: Stripe;
  private ledger: LedgerEngine;

  constructor(secretKey: string, private readonly db: SupabaseClient) {
    this.stripe = new Stripe(secretKey, { apiVersion: '2024-06-20' });
    this.ledger = new LedgerEngine(db);
  }

  /**
   * Create PaymentIntent for coin purchase
   */
  async createCoinPurchaseIntent(params: {
    userId: string;
    packageId: string;
    customerId?: string;
  }): Promise<{ clientSecret: string; paymentIntentId: string }> {
    // Get package details
    const { data: pkg } = await this.db
      .from('coin_packages')
      .select('*')
      .eq('id', params.packageId)
      .eq('is_active', true)
      .single();

    if (!pkg) throw new Error('Package not found or inactive');

    // Create or get Stripe customer
    const customerId = params.customerId || await this.getOrCreateCustomer(params.userId);

    // Create PaymentIntent on platform (not on connected account)
    const intent = await this.stripe.paymentIntents.create({
      amount: pkg.price_usd,
      currency: 'usd',
      customer: customerId,
      metadata: {
        user_id: params.userId,
        package_id: params.packageId,
        coins: pkg.coins.toString(),
        bonus_coins: pkg.bonus_coins.toString(),
        platform: 'rotationtv',
      },
      automatic_payment_methods: { enabled: true },
    });

    // Record pending transaction
    await this.db.from('payment_transactions').insert({
      user_id: params.userId,
      package_id: params.packageId,
      amount_usd: pkg.price_usd,
      coins_credited: 0,
      stripe_payment_intent_id: intent.id,
      status: 'pending',
    });

    return { clientSecret: intent.client_secret!, paymentIntentId: intent.id };
  }

  /**
   * Fulfill coin purchase after payment confirmation
   */
  async fulfillCoinPurchase(paymentIntentId: string): Promise<void> {
    const { data: tx } = await this.db
      .from('payment_transactions')
      .select('*, coin_packages(*)')
      .eq('stripe_payment_intent_id', paymentIntentId)
      .single();

    if (!tx || tx.status === 'completed') return;

    const pkg = tx.coin_packages;
    const totalCoins = pkg.coins + pkg.bonus_coins;

    // Get user wallet
    const { data: wallet } = await this.db
      .from('wallets')
      .select('id')
      .eq('user_id', tx.user_id)
      .single();

    if (!wallet) throw new Error('Wallet not found');

    // Credit via ledger
    await this.ledger.processCoinPurchase({
      walletId: wallet.id,
      coins: pkg.coins,
      bonusCoins: pkg.bonus_coins,
      paymentId: tx.id,
      amountUsd: tx.amount_usd,
    });

    // Update wallet balance
    await this.db.from('wallets').update({
      balance_coins: this.db.rpc('increment_balance', { wallet_id: wallet.id, amount: totalCoins }),
    }).eq('id', wallet.id);

    // Update transaction
    await this.db.from('payment_transactions').update({
      status: 'completed',
      coins_credited: totalCoins,
    }).eq('id', tx.id);
  }

  private async getOrCreateCustomer(userId: string): Promise<string> {
    const { data: profile } = await this.db
      .from('profiles')
      .select('username')
      .eq('user_id', userId)
      .single();

    const customer = await this.stripe.customers.create({
      metadata: { user_id: userId, platform: 'rotationtv' },
      name: profile?.username || undefined,
    });
    return customer.id;
  }
}
