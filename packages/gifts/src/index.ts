import type { SupabaseClient } from '@supabase/supabase-js';
import { LedgerEngine } from '@rotationtv/ledger';
import type { Gift, GiftTransaction, SplitConfig } from '@rotationtv/types';

export interface SendGiftParams {
  senderId: string;
  receiverId: string;
  giftId: string;
  streamId: string | null;
  quantity: number;
  comboCount?: number;
}

export interface GiftResult {
  transactionId: string;
  coinsCost: number;
  diamondsAwarded: number;
  comboMultiplier: number;
  creatorReceived: number;
}

/**
 * Gift Service - handles sending, combos, and streaks
 */
export class GiftService {
  private ledger: LedgerEngine;

  constructor(private readonly db: SupabaseClient) {
    this.ledger = new LedgerEngine(db);
  }

  /**
   * Send a gift from viewer to creator
   */
  async sendGift(params: SendGiftParams): Promise<GiftResult> {
    // Get gift details
    const { data: gift } = await this.db
      .from('gifts')
      .select('*')
      .eq('id', params.giftId)
      .eq('is_active', true)
      .single();

    if (!gift) throw new GiftError('Gift not found or inactive', 'GIFT_NOT_FOUND');

    // Check sender balance
    const { data: senderWallet } = await this.db
      .from('wallets')
      .select('id, balance_coins')
      .eq('user_id', params.senderId)
      .single();

    if (!senderWallet) throw new GiftError('Sender wallet not found', 'WALLET_NOT_FOUND');

    const totalCost = gift.coin_cost * params.quantity;
    if (senderWallet.balance_coins < totalCost) {
      throw new GiftError('Insufficient coins', 'INSUFFICIENT_BALANCE');
    }

    // Calculate combo multiplier
    const comboMultiplier = this.calculateComboMultiplier(
      gift.combo_multiplier,
      params.comboCount || 1
    );

    // Get fee config
    const { data: feeConfig } = await this.db
      .from('fee_configurations')
      .select('*')
      .eq('name', 'default')
      .single();

    const splitConfig: SplitConfig = {
      creatorRate: Number(feeConfig?.creator_rate) || 0.60,
      agencyRate: Number(feeConfig?.agency_rate) || 0.10,
      platformRate: Number(feeConfig?.platform_rate) || 0.30,
    };

    // Get receiver wallet
    const { data: receiverWallet } = await this.db
      .from('wallets')
      .select('id')
      .eq('user_id', params.receiverId)
      .single();

    if (!receiverWallet) throw new GiftError('Receiver wallet not found', 'WALLET_NOT_FOUND');

    // Check if creator has agency
    const { data: creatorProfile } = await this.db
      .from('profiles')
      .select('agency_id')
      .eq('user_id', params.receiverId)
      .single();

    let agencyWalletId: string | undefined;
    if (creatorProfile?.agency_id) {
      const { data: agency } = await this.db
        .from('agencies')
        .select('owner_id')
        .eq('id', creatorProfile.agency_id)
        .single();
      if (agency) {
        const { data: agencyWallet } = await this.db
          .from('wallets')
          .select('id')
          .eq('user_id', agency.owner_id)
          .single();
        agencyWalletId = agencyWallet?.id;
      }
    }

    const diamondValue = Math.floor(gift.diamond_value * params.quantity * comboMultiplier);

    // Process through ledger
    const { split, transactionId } = await this.ledger.processGiftSplit({
      senderId: senderWallet.id,
      receiverId: receiverWallet.id,
      giftId: params.giftId,
      streamId: params.streamId,
      coinCost: totalCost,
      diamondValue,
      quantity: params.quantity,
      splitConfig,
      agencyWalletId,
    });

    // Record gift transaction
    await this.db.from('gift_transactions').insert({
      sender_id: params.senderId,
      receiver_id: params.receiverId,
      gift_id: params.giftId,
      stream_id: params.streamId,
      quantity: params.quantity,
      coin_cost: totalCost,
      diamond_value: diamondValue,
      combo_count: params.comboCount || 1,
    });

    // Update stream gifts value
    if (params.streamId) {
      await this.db.rpc('increment_stream_gifts', {
        p_stream_id: params.streamId,
        p_value: diamondValue,
      });
    }

    return {
      transactionId,
      coinsCost: totalCost,
      diamondsAwarded: diamondValue,
      comboMultiplier,
      creatorReceived: split.creatorAmount,
    };
  }

  /**
   * Get available gifts grouped by tier
   */
  async getGiftCatalog(): Promise<Record<string, Gift[]>> {
    const { data: gifts } = await this.db
      .from('gifts')
      .select('*')
      .eq('is_active', true)
      .order('sort_order');

    const catalog: Record<string, Gift[]> = {};
    for (const gift of (gifts || [])) {
      if (!catalog[gift.tier]) catalog[gift.tier] = [];
      catalog[gift.tier].push(gift as unknown as Gift);
    }
    return catalog;
  }

  private calculateComboMultiplier(baseMultiplier: number, comboCount: number): number {
    if (comboCount <= 1) return 1;
    // Combo bonus: base * log2(comboCount) capped at 5x
    return Math.min(baseMultiplier * Math.log2(comboCount + 1), 5);
  }
}

export class GiftError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'GiftError';
  }
}
