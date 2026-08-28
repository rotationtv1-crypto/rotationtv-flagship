// RotationTV Core Types

// === User & Profile Types ===
export type UserRole = 'viewer' | 'creator' | 'agency' | 'admin' | 'super_admin';
export type KycStatus = 'none' | 'pending' | 'verified' | 'rejected';
export type AccountStatus = 'active' | 'suspended' | 'banned' | 'deactivated';

export interface Profile {
  id: string;
  user_id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  role: UserRole;
  kyc_status: KycStatus;
  account_status: AccountStatus;
  follower_count: number;
  following_count: number;
  level: number;
  xp: number;
  agency_id: string | null;
  stripe_account_id: string | null;
  created_at: string;
  updated_at: string;
}

// === Wallet & Ledger Types ===
export type Currency = 'USD' | 'coins' | 'diamonds';
export type LedgerEntryType = 'credit' | 'debit' | 'hold' | 'release' | 'transfer';
export type LedgerCategory = 
  | 'gift_received' | 'gift_sent' | 'coin_purchase' 
  | 'withdrawal' | 'platform_fee' | 'agency_split'
  | 'battle_reward' | 'subscription' | 'tip' | 'refund';

export interface Wallet {
  id: string;
  user_id: string;
  balance_coins: number;
  balance_diamonds: number;
  balance_usd: number;
  held_amount: number;
  lifetime_earned: number;
  lifetime_spent: number;
  created_at: string;
  updated_at: string;
}

export interface LedgerEntry {
  id: string;
  wallet_id: string;
  entry_type: LedgerEntryType;
  category: LedgerCategory;
  amount: number;
  currency: Currency;
  balance_after: number;
  reference_id: string | null;
  reference_type: string | null;
  metadata: Record<string, unknown>;
  idempotency_key: string;
  created_at: string;
}

// === Live Stream Types ===
export type StreamMode = 'solo' | 'pk_battle' | 'panel' | 'audio_room';
export type StreamStatus = 'scheduled' | 'live' | 'ended' | 'cancelled';
export type PKBattleStatus = 'pending' | 'accepted' | 'live' | 'ended' | 'cancelled';

export interface LiveStream {
  id: string;
  host_id: string;
  title: string;
  mode: StreamMode;
  status: StreamStatus;
  room_id: string;
  viewer_count: number;
  peak_viewers: number;
  gifts_value: number;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
}

export interface PKMatch {
  id: string;
  stream_id: string;
  challenger_id: string;
  defender_id: string;
  status: PKBattleStatus;
  challenger_score: number;
  defender_score: number;
  winner_id: string | null;
  duration_seconds: number;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
}

// === Gift Types ===
export type GiftTier = 'free' | 'basic' | 'premium' | 'luxury' | 'legendary';

export interface Gift {
  id: string;
  name: string;
  slug: string;
  icon_url: string;
  animation_url: string | null;
  tier: GiftTier;
  coin_cost: number;
  diamond_value: number;
  combo_multiplier: number;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface GiftTransaction {
  id: string;
  sender_id: string;
  receiver_id: string;
  gift_id: string;
  stream_id: string | null;
  quantity: number;
  coin_cost: number;
  diamond_value: number;
  combo_count: number;
  ledger_entry_id: string;
  created_at: string;
}

// === Payment Types ===
export type PaymentStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'refunded';
export type ConnectStatus = 'onboarding' | 'pending_verification' | 'active' | 'restricted' | 'disabled';

export interface CoinPackage {
  id: string;
  name: string;
  coins: number;
  price_usd: number;
  bonus_coins: number;
  is_featured: boolean;
  is_active: boolean;
}

export interface PaymentTransaction {
  id: string;
  user_id: string;
  amount_usd: number;
  coins_credited: number;
  stripe_payment_intent_id: string;
  status: PaymentStatus;
  metadata: Record<string, unknown>;
  created_at: string;
}

// === Agency Types ===
export interface Agency {
  id: string;
  name: string;
  owner_id: string;
  logo_url: string | null;
  commission_rate: number;
  stripe_account_id: string | null;
  connect_status: ConnectStatus;
  member_count: number;
  total_earnings: number;
  created_at: string;
}

// === Automation Types ===
export type AutomationStatus = 'active' | 'paused' | 'disabled' | 'error';
export type AutomationTrigger = 'gift_received' | 'follower_milestone' | 'stream_start' | 'stream_end' | 'pk_win' | 'scheduled';

export interface AutomationRule {
  id: string;
  creator_id: string;
  name: string;
  trigger: AutomationTrigger;
  conditions: Record<string, unknown>;
  actions: Record<string, unknown>[];
  status: AutomationStatus;
  kill_switch: boolean;
  dry_run: boolean;
  execution_count: number;
  last_executed_at: string | null;
  created_at: string;
}

// === Admin Types ===
export interface AuditLog {
  id: string;
  actor_id: string;
  action: string;
  target_type: string;
  target_id: string;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

// === Fee Configuration ===
export interface FeeConfig {
  platform_rate: number;   // e.g., 0.30 = 30%
  agency_rate: number;     // e.g., 0.10 = 10%
  creator_rate: number;    // e.g., 0.60 = 60%
  stripe_rate: number;     // 0.029 + 0.30
  min_withdrawal: number;
  max_withdrawal: number;
}

export const DEFAULT_FEE_CONFIG: FeeConfig = {
  platform_rate: 0.30,
  agency_rate: 0.10,
  creator_rate: 0.60,
  stripe_rate: 0.029,
  min_withdrawal: 50,
  max_withdrawal: 10000,
};
