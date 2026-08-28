import type { SupabaseClient } from '@supabase/supabase-js';
import type { LedgerEntryType, LedgerCategory, Currency } from '@rotationtv/types';

export interface LedgerTransactionInput {
  walletId: string;
  entryType: LedgerEntryType;
  category: LedgerCategory;
  amount: number;
  currency: Currency;
  referenceId?: string;
  referenceType?: string;
  metadata?: Record<string, unknown>;
  idempotencyKey: string;
}

export interface SplitConfig {
  creatorRate: number;
  agencyRate: number;
  platformRate: number;
}

export interface SplitResult {
  creatorAmount: number;
  agencyAmount: number;
  platformAmount: number;
  totalAmount: number;
}

/**
 * LedgerEngine - Append-only double-entry ledger for RotationTV
 * 
 * All monetary operations go through this engine to ensure:
 * 1. Idempotency (duplicate prevention via idempotency_key)
 * 2. Atomicity (single transaction per entry)
 * 3. Auditability (full history, no modifications)
 * 4. Correct split calculations (Creator/Agency/Platform)
 */
export class LedgerEngine {
  constructor(private readonly db: SupabaseClient) {}

  /**
   * Record a single ledger entry atomically
   */
  async recordEntry(input: LedgerTransactionInput): Promise<{ id: string; balanceAfter: number }> {
    const { data, error } = await this.db.rpc('ledger_record_entry', {
      p_wallet_id: input.walletId,
      p_entry_type: input.entryType,
      p_category: input.category,
      p_amount: input.amount,
      p_currency: input.currency,
      p_reference_id: input.referenceId || null,
      p_reference_type: input.referenceType || null,
      p_metadata: input.metadata || {},
      p_idempotency_key: input.idempotencyKey,
    });

    if (error) {
      if (error.code === '23505') {
        // Duplicate idempotency key - return existing entry
        const { data: existing } = await this.db
          .from('ledger_entries')
          .select('id, balance_after')
          .eq('idempotency_key', input.idempotencyKey)
          .single();
        if (existing) return { id: existing.id, balanceAfter: existing.balance_after };
      }
      throw new LedgerError(`Failed to record entry: ${error.message}`, error.code);
    }

    return { id: data.id, balanceAfter: data.balance_after };
  }

  /**
   * Process a gift transaction with full split
   */
  async processGiftSplit(params: {
    senderId: string;
    receiverId: string;
    giftId: string;
    streamId: string | null;
    coinCost: number;
    diamondValue: number;
    quantity: number;
    splitConfig: SplitConfig;
    agencyWalletId?: string;
  }): Promise<{ split: SplitResult; transactionId: string }> {
    const totalDiamonds = params.diamondValue * params.quantity;
    const split = this.calculateSplit(totalDiamonds, params.splitConfig);
    const txId = crypto.randomUUID();

    // 1. Debit sender (coins)
    await this.recordEntry({
      walletId: params.senderId,
      entryType: 'debit',
      category: 'gift_sent',
      amount: params.coinCost * params.quantity,
      currency: 'coins',
      referenceId: txId,
      referenceType: 'gift_transaction',
      idempotencyKey: `gift_send_${txId}`,
    });

    // 2. Credit receiver (diamonds - creator share)
    await this.recordEntry({
      walletId: params.receiverId,
      entryType: 'credit',
      category: 'gift_received',
      amount: split.creatorAmount,
      currency: 'diamonds',
      referenceId: txId,
      referenceType: 'gift_transaction',
      idempotencyKey: `gift_recv_${txId}`,
    });

    // 3. Credit agency if applicable
    if (params.agencyWalletId && split.agencyAmount > 0) {
      await this.recordEntry({
        walletId: params.agencyWalletId,
        entryType: 'credit',
        category: 'agency_split',
        amount: split.agencyAmount,
        currency: 'diamonds',
        referenceId: txId,
        referenceType: 'gift_transaction',
        idempotencyKey: `gift_agency_${txId}`,
      });
    }

    // 4. Credit platform
    await this.recordEntry({
      walletId: 'platform',
      entryType: 'credit',
      category: 'platform_fee',
      amount: split.platformAmount,
      currency: 'diamonds',
      referenceId: txId,
      referenceType: 'gift_transaction',
      idempotencyKey: `gift_platform_${txId}`,
    });

    return { split, transactionId: txId };
  }

  /**
   * Calculate revenue split between Creator, Agency, and Platform
   */
  calculateSplit(totalAmount: number, config: SplitConfig): SplitResult {
    const creatorAmount = Math.floor(totalAmount * config.creatorRate);
    const agencyAmount = Math.floor(totalAmount * config.agencyRate);
    const platformAmount = totalAmount - creatorAmount - agencyAmount; // remainder to platform

    return {
      creatorAmount,
      agencyAmount,
      platformAmount,
      totalAmount,
    };
  }

  /**
   * Get live fee preview for UI
   */
  getFeePreview(amount: number, config: SplitConfig): {
    creatorGets: number;
    agencyGets: number;
    platformFee: number;
    effectiveRate: number;
  } {
    const split = this.calculateSplit(amount, config);
    return {
      creatorGets: split.creatorAmount,
      agencyGets: split.agencyAmount,
      platformFee: split.platformAmount,
      effectiveRate: split.platformAmount / amount,
    };
  }

  /**
   * Process coin purchase
   */
  async processCoinPurchase(params: {
    walletId: string;
    coins: number;
    bonusCoins: number;
    paymentId: string;
    amountUsd: number;
  }): Promise<{ ledgerEntryId: string }> {
    const result = await this.recordEntry({
      walletId: params.walletId,
      entryType: 'credit',
      category: 'coin_purchase',
      amount: params.coins + params.bonusCoins,
      currency: 'coins',
      referenceId: params.paymentId,
      referenceType: 'payment_transaction',
      metadata: {
        base_coins: params.coins,
        bonus_coins: params.bonusCoins,
        amount_usd: params.amountUsd,
      },
      idempotencyKey: `purchase_${params.paymentId}`,
    });

    return { ledgerEntryId: result.id };
  }

  /**
   * Process withdrawal request
   */
  async processWithdrawal(params: {
    walletId: string;
    diamonds: number;
    usdAmount: number;
    withdrawalId: string;
  }): Promise<{ ledgerEntryId: string }> {
    // Place hold on diamonds
    const result = await this.recordEntry({
      walletId: params.walletId,
      entryType: 'hold',
      category: 'withdrawal',
      amount: params.diamonds,
      currency: 'diamonds',
      referenceId: params.withdrawalId,
      referenceType: 'withdrawal',
      metadata: { usd_amount: params.usdAmount },
      idempotencyKey: `withdrawal_hold_${params.withdrawalId}`,
    });

    return { ledgerEntryId: result.id };
  }

  /**
   * Get wallet balance with held amounts
   */
  async getBalance(walletId: string): Promise<{
    coins: number;
    diamonds: number;
    usd: number;
    held: number;
    available: number;
  }> {
    const { data, error } = await this.db
      .from('wallets')
      .select('balance_coins, balance_diamonds, balance_usd, held_amount')
      .eq('id', walletId)
      .single();

    if (error || !data) throw new LedgerError('Wallet not found', 'NOT_FOUND');

    return {
      coins: data.balance_coins,
      diamonds: data.balance_diamonds,
      usd: data.balance_usd,
      held: data.held_amount,
      available: data.balance_diamonds - data.held_amount,
    };
  }
}

export class LedgerError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'LedgerError';
  }
}

export { LedgerEngine as default };
