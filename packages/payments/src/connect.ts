import Stripe from 'stripe';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface OnboardingResult {
  accountId: string;
  onboardingUrl: string;
}

/**
 * Stripe Connect - Separate Charges and Transfers
 * 
 * Flow:
 * 1. Creator/Agency onboards via Connect Express
 * 2. Viewers buy coins via PaymentIntents (charge on platform)
 * 3. Creators cash out diamonds → Transfer to their connected account
 * 
 * This implements "Separate Charges and Transfers" pattern:
 * - Platform charges the viewer
 * - Platform later transfers earnings to creator/agency
 * - Platform retains its fee automatically
 */
export class StripeConnectService {
  private stripe: Stripe;

  constructor(
    private readonly secretKey: string,
    private readonly db: SupabaseClient,
    private readonly baseUrl: string
  ) {
    this.stripe = new Stripe(secretKey, { apiVersion: '2024-06-20' });
  }

  /**
   * Create Connect Express account and generate onboarding link
   */
  async createConnectAccount(userId: string, email: string, country: string = 'US'): Promise<OnboardingResult> {
    // Create the Express account
    const account = await this.stripe.accounts.create({
      type: 'express',
      email,
      country,
      capabilities: {
        transfers: { requested: true },
      },
      metadata: { user_id: userId, platform: 'rotationtv' },
    });

    // Generate onboarding link
    const accountLink = await this.stripe.accountLinks.create({
      account: account.id,
      refresh_url: `${this.baseUrl}/connect/refresh?account=${account.id}`,
      return_url: `${this.baseUrl}/connect/complete?account=${account.id}`,
      type: 'account_onboarding',
    });

    // Store in database
    await this.db.from('stripe_connect_accounts').upsert({
      user_id: userId,
      stripe_account_id: account.id,
      connect_status: 'onboarding',
      country,
      onboarding_url: accountLink.url,
    });

    return { accountId: account.id, onboardingUrl: accountLink.url };
  }

  /**
   * Generate new onboarding link for incomplete accounts
   */
  async refreshOnboardingLink(accountId: string): Promise<string> {
    const accountLink = await this.stripe.accountLinks.create({
      account: accountId,
      refresh_url: `${this.baseUrl}/connect/refresh?account=${accountId}`,
      return_url: `${this.baseUrl}/connect/complete?account=${accountId}`,
      type: 'account_onboarding',
    });
    return accountLink.url;
  }

  /**
   * Check account status and update database
   */
  async syncAccountStatus(accountId: string): Promise<void> {
    const account = await this.stripe.accounts.retrieve(accountId);

    let status: string = 'onboarding';
    if (account.charges_enabled && account.payouts_enabled) {
      status = 'active';
    } else if (account.details_submitted) {
      status = 'pending_verification';
    } else if (account.requirements?.disabled_reason) {
      status = 'restricted';
    }

    await this.db.from('stripe_connect_accounts').update({
      connect_status: status,
      charges_enabled: account.charges_enabled,
      payouts_enabled: account.payouts_enabled,
      details_submitted: account.details_submitted ?? false,
    }).eq('stripe_account_id', accountId);
  }

  /**
   * Transfer earnings to connected account (Separate Transfer)
   */
  async transferToCreator(params: {
    connectedAccountId: string;
    amountCents: number;
    withdrawalId: string;
    description?: string;
  }): Promise<Stripe.Transfer> {
    const transfer = await this.stripe.transfers.create({
      amount: params.amountCents,
      currency: 'usd',
      destination: params.connectedAccountId,
      description: params.description || 'RotationTV creator payout',
      metadata: {
        withdrawal_id: params.withdrawalId,
        platform: 'rotationtv',
      },
    });

    // Record in database
    await this.db.from('withdrawals').update({
      stripe_transfer_id: transfer.id,
      status: 'processing',
    }).eq('id', params.withdrawalId);

    return transfer;
  }

  /**
   * Get Express dashboard login link
   */
  async getDashboardLink(accountId: string): Promise<string> {
    const link = await this.stripe.accounts.createLoginLink(accountId);
    return link.url;
  }

  /**
   * List all connected accounts (admin)
   */
  async listAccounts(limit: number = 25): Promise<Stripe.Account[]> {
    const result = await this.stripe.accounts.list({ limit });
    return result.data;
  }
}
