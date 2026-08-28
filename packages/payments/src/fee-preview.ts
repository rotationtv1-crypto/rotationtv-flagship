import type { FeeConfig } from '@rotationtv/types';

export interface FeePreviewResult {
  inputAmount: number;
  creatorReceives: number;
  agencyReceives: number;
  platformFee: number;
  stripeFee: number;
  netToCreator: number;
  effectiveCreatorRate: number;
}

/**
 * Live Fee Preview Engine
 * Shows creators/viewers exactly how funds will be split before any action
 */
export class FeePreviewEngine {
  constructor(private readonly config: FeeConfig) {}

  /**
   * Preview gift split for a given coin amount
   */
  previewGiftSplit(coinAmount: number): FeePreviewResult {
    const diamondEquivalent = Math.floor(coinAmount * 0.6); // 60% conversion
    const creatorReceives = Math.floor(diamondEquivalent * this.config.creator_rate);
    const agencyReceives = Math.floor(diamondEquivalent * this.config.agency_rate);
    const platformFee = diamondEquivalent - creatorReceives - agencyReceives;

    return {
      inputAmount: coinAmount,
      creatorReceives,
      agencyReceives,
      platformFee,
      stripeFee: 0,
      netToCreator: creatorReceives,
      effectiveCreatorRate: creatorReceives / coinAmount,
    };
  }

  /**
   * Preview withdrawal (diamonds → USD)
   */
  previewWithdrawal(diamonds: number, exchangeRate: number = 0.01): FeePreviewResult {
    const grossUsd = Math.floor(diamonds * exchangeRate * 100); // cents
    const stripeFee = Math.floor(grossUsd * this.config.stripe_rate) + 30; // 2.9% + $0.30
    const netToCreator = grossUsd - stripeFee;

    return {
      inputAmount: diamonds,
      creatorReceives: grossUsd,
      agencyReceives: 0,
      platformFee: 0,
      stripeFee,
      netToCreator,
      effectiveCreatorRate: netToCreator / grossUsd,
    };
  }

  /**
   * Preview coin purchase (what viewer pays → what coins they get)
   */
  previewCoinPurchase(usdCents: number, packageCoins: number, bonusCoins: number): {
    totalCoins: number;
    costPerCoin: number;
    bonusPercentage: number;
  } {
    const totalCoins = packageCoins + bonusCoins;
    return {
      totalCoins,
      costPerCoin: usdCents / totalCoins,
      bonusPercentage: bonusCoins / packageCoins,
    };
  }
}
