-- RotationTV Flagship Schema
-- Full production migration with 30+ tables, RLS, indexes, and triggers

-- =============================================================================
-- EXTENSIONS
-- =============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- =============================================================================
-- ENUMS
-- =============================================================================
CREATE TYPE user_role AS ENUM ('viewer', 'creator', 'agency', 'admin', 'super_admin');
CREATE TYPE kyc_status AS ENUM ('none', 'pending', 'verified', 'rejected');
CREATE TYPE account_status AS ENUM ('active', 'suspended', 'banned', 'deactivated');
CREATE TYPE stream_mode AS ENUM ('solo', 'pk_battle', 'panel', 'audio_room');
CREATE TYPE stream_status AS ENUM ('scheduled', 'live', 'ended', 'cancelled');
CREATE TYPE pk_battle_status AS ENUM ('pending', 'accepted', 'live', 'ended', 'cancelled');
CREATE TYPE gift_tier AS ENUM ('free', 'basic', 'premium', 'luxury', 'legendary');
CREATE TYPE ledger_entry_type AS ENUM ('credit', 'debit', 'hold', 'release', 'transfer');
CREATE TYPE ledger_category AS ENUM (
  'gift_received', 'gift_sent', 'coin_purchase',
  'withdrawal', 'platform_fee', 'agency_split',
  'battle_reward', 'subscription', 'tip', 'refund'
);
CREATE TYPE payment_status AS ENUM ('pending', 'processing', 'completed', 'failed', 'refunded');
CREATE TYPE connect_status AS ENUM ('onboarding', 'pending_verification', 'active', 'restricted', 'disabled');
CREATE TYPE automation_status AS ENUM ('active', 'paused', 'disabled', 'error');
CREATE TYPE automation_trigger AS ENUM ('gift_received', 'follower_milestone', 'stream_start', 'stream_end', 'pk_win', 'scheduled');
CREATE TYPE withdrawal_status AS ENUM ('pending', 'processing', 'completed', 'failed', 'cancelled');
CREATE TYPE report_status AS ENUM ('open', 'investigating', 'resolved', 'dismissed');
CREATE TYPE notification_type AS ENUM ('gift', 'follow', 'pk_invite', 'system', 'payment', 'moderation');

-- =============================================================================
-- TABLE 1: PROFILES
-- =============================================================================
CREATE TABLE profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  username VARCHAR(30) NOT NULL UNIQUE,
  display_name VARCHAR(100) NOT NULL,
  avatar_url TEXT,
  cover_url TEXT,
  bio TEXT,
  role user_role NOT NULL DEFAULT 'viewer',
  kyc_status kyc_status NOT NULL DEFAULT 'none',
  account_status account_status NOT NULL DEFAULT 'active',
  follower_count INTEGER NOT NULL DEFAULT 0,
  following_count INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  xp BIGINT NOT NULL DEFAULT 0,
  agency_id UUID,
  stripe_account_id TEXT,
  country_code VARCHAR(2),
  language VARCHAR(5) DEFAULT 'en',
  is_verified BOOLEAN NOT NULL DEFAULT false,
  last_active_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_profiles_username ON profiles USING gin(username gin_trgm_ops);
CREATE INDEX idx_profiles_role ON profiles(role);
CREATE INDEX idx_profiles_agency ON profiles(agency_id);

-- =============================================================================
-- TABLE 2: AGENCIES
-- =============================================================================
CREATE TABLE agencies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  owner_id UUID NOT NULL REFERENCES profiles(id),
  logo_url TEXT,
  description TEXT,
  commission_rate DECIMAL(5,4) NOT NULL DEFAULT 0.1000,
  stripe_account_id TEXT,
  connect_status connect_status NOT NULL DEFAULT 'onboarding',
  member_count INTEGER NOT NULL DEFAULT 0,
  total_earnings BIGINT NOT NULL DEFAULT 0,
  is_verified BOOLEAN NOT NULL DEFAULT false,
  max_members INTEGER NOT NULL DEFAULT 50,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE profiles ADD CONSTRAINT fk_profiles_agency FOREIGN KEY (agency_id) REFERENCES agencies(id);

-- =============================================================================
-- TABLE 3: WALLETS
-- =============================================================================
CREATE TABLE wallets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  balance_coins BIGINT NOT NULL DEFAULT 0 CHECK (balance_coins >= 0),
  balance_diamonds BIGINT NOT NULL DEFAULT 0 CHECK (balance_diamonds >= 0),
  balance_usd BIGINT NOT NULL DEFAULT 0 CHECK (balance_usd >= 0), -- stored in cents
  held_amount BIGINT NOT NULL DEFAULT 0 CHECK (held_amount >= 0),
  lifetime_earned BIGINT NOT NULL DEFAULT 0,
  lifetime_spent BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- TABLE 4: LEDGER ENTRIES (Append-Only)
-- =============================================================================
CREATE TABLE ledger_entries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  wallet_id UUID NOT NULL REFERENCES wallets(id),
  entry_type ledger_entry_type NOT NULL,
  category ledger_category NOT NULL,
  amount BIGINT NOT NULL,
  currency VARCHAR(10) NOT NULL DEFAULT 'coins',
  balance_after BIGINT NOT NULL,
  reference_id UUID,
  reference_type VARCHAR(50),
  metadata JSONB NOT NULL DEFAULT '{}',
  idempotency_key VARCHAR(255) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Append-only: no UPDATE or DELETE allowed via trigger
CREATE INDEX idx_ledger_wallet ON ledger_entries(wallet_id, created_at DESC);
CREATE INDEX idx_ledger_idempotency ON ledger_entries(idempotency_key);
CREATE INDEX idx_ledger_reference ON ledger_entries(reference_id, reference_type);

-- =============================================================================
-- TABLE 5: PLATFORM WALLET (Treasury)
-- =============================================================================
CREATE TABLE platform_wallet (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  balance_usd BIGINT NOT NULL DEFAULT 0,
  balance_coins BIGINT NOT NULL DEFAULT 0,
  balance_diamonds BIGINT NOT NULL DEFAULT 0,
  total_fees_collected BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- TABLE 6: COIN PACKAGES
-- =============================================================================
CREATE TABLE coin_packages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(50) NOT NULL,
  coins INTEGER NOT NULL,
  price_usd INTEGER NOT NULL, -- cents
  bonus_coins INTEGER NOT NULL DEFAULT 0,
  stripe_price_id TEXT,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- TABLE 7: PAYMENT TRANSACTIONS
-- =============================================================================
CREATE TABLE payment_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  package_id UUID REFERENCES coin_packages(id),
  amount_usd INTEGER NOT NULL, -- cents
  coins_credited INTEGER NOT NULL DEFAULT 0,
  stripe_payment_intent_id TEXT UNIQUE,
  stripe_charge_id TEXT,
  status payment_status NOT NULL DEFAULT 'pending',
  failure_reason TEXT,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payments_user ON payment_transactions(user_id, created_at DESC);
CREATE INDEX idx_payments_stripe ON payment_transactions(stripe_payment_intent_id);

-- =============================================================================
-- TABLE 8: WITHDRAWALS
-- =============================================================================
CREATE TABLE withdrawals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  amount_usd INTEGER NOT NULL, -- cents
  diamonds_converted BIGINT NOT NULL,
  stripe_transfer_id TEXT,
  stripe_payout_id TEXT,
  status withdrawal_status NOT NULL DEFAULT 'pending',
  failure_reason TEXT,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_withdrawals_user ON withdrawals(user_id, created_at DESC);

-- =============================================================================
-- TABLE 9: GIFTS
-- =============================================================================
CREATE TABLE gifts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(50) NOT NULL,
  slug VARCHAR(50) NOT NULL UNIQUE,
  icon_url TEXT NOT NULL,
  animation_url TEXT,
  animation_type VARCHAR(20) DEFAULT 'lottie',
  tier gift_tier NOT NULL DEFAULT 'basic',
  coin_cost INTEGER NOT NULL,
  diamond_value INTEGER NOT NULL,
  combo_multiplier DECIMAL(3,2) NOT NULL DEFAULT 1.00,
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_limited BOOLEAN NOT NULL DEFAULT false,
  available_until TIMESTAMPTZ,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- TABLE 10: GIFT TRANSACTIONS
-- =============================================================================
CREATE TABLE gift_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sender_id UUID NOT NULL REFERENCES auth.users(id),
  receiver_id UUID NOT NULL REFERENCES auth.users(id),
  gift_id UUID NOT NULL REFERENCES gifts(id),
  stream_id UUID,
  quantity INTEGER NOT NULL DEFAULT 1,
  coin_cost BIGINT NOT NULL,
  diamond_value BIGINT NOT NULL,
  combo_count INTEGER NOT NULL DEFAULT 1,
  sender_ledger_id UUID REFERENCES ledger_entries(id),
  receiver_ledger_id UUID REFERENCES ledger_entries(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_gift_tx_sender ON gift_transactions(sender_id, created_at DESC);
CREATE INDEX idx_gift_tx_receiver ON gift_transactions(receiver_id, created_at DESC);
CREATE INDEX idx_gift_tx_stream ON gift_transactions(stream_id, created_at DESC);

-- =============================================================================
-- TABLE 11: LIVE STREAMS
-- =============================================================================
CREATE TABLE live_streams (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  host_id UUID NOT NULL REFERENCES auth.users(id),
  title VARCHAR(200) NOT NULL,
  description TEXT,
  mode stream_mode NOT NULL DEFAULT 'solo',
  status stream_status NOT NULL DEFAULT 'scheduled',
  room_id TEXT NOT NULL,
  room_token TEXT,
  thumbnail_url TEXT,
  viewer_count INTEGER NOT NULL DEFAULT 0,
  peak_viewers INTEGER NOT NULL DEFAULT 0,
  gifts_value BIGINT NOT NULL DEFAULT 0,
  is_recorded BOOLEAN NOT NULL DEFAULT false,
  recording_url TEXT,
  category VARCHAR(50),
  tags TEXT[] DEFAULT '{}',
  scheduled_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_streams_host ON live_streams(host_id, created_at DESC);
CREATE INDEX idx_streams_status ON live_streams(status, viewer_count DESC);
CREATE INDEX idx_streams_room ON live_streams(room_id);

-- =============================================================================
-- TABLE 12: STREAM VIEWERS
-- =============================================================================
CREATE TABLE stream_viewers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stream_id UUID NOT NULL REFERENCES live_streams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  left_at TIMESTAMPTZ,
  watch_duration_seconds INTEGER NOT NULL DEFAULT 0,
  gifts_sent_value BIGINT NOT NULL DEFAULT 0,
  UNIQUE(stream_id, user_id)
);

CREATE INDEX idx_viewers_stream ON stream_viewers(stream_id);

-- =============================================================================
-- TABLE 13: PK MATCHES (Battles)
-- =============================================================================
CREATE TABLE pk_matches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stream_id UUID NOT NULL REFERENCES live_streams(id),
  challenger_id UUID NOT NULL REFERENCES auth.users(id),
  defender_id UUID NOT NULL REFERENCES auth.users(id),
  status pk_battle_status NOT NULL DEFAULT 'pending',
  challenger_score BIGINT NOT NULL DEFAULT 0,
  defender_score BIGINT NOT NULL DEFAULT 0,
  winner_id UUID REFERENCES auth.users(id),
  duration_seconds INTEGER NOT NULL DEFAULT 300,
  stakes_amount BIGINT NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_pk_stream ON pk_matches(stream_id);
CREATE INDEX idx_pk_participants ON pk_matches(challenger_id, defender_id);

-- =============================================================================
-- TABLE 14: PK ROUNDS
-- =============================================================================
CREATE TABLE pk_rounds (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  match_id UUID NOT NULL REFERENCES pk_matches(id) ON DELETE CASCADE,
  round_number INTEGER NOT NULL,
  challenger_score BIGINT NOT NULL DEFAULT 0,
  defender_score BIGINT NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  UNIQUE(match_id, round_number)
);

-- =============================================================================
-- TABLE 15: FOLLOWS
-- =============================================================================
CREATE TABLE follows (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  follower_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(follower_id, following_id),
  CHECK(follower_id != following_id)
);

CREATE INDEX idx_follows_follower ON follows(follower_id);
CREATE INDEX idx_follows_following ON follows(following_id);

-- =============================================================================
-- TABLE 16: SUBSCRIPTIONS (Creator Subscriptions)
-- =============================================================================
CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subscriber_id UUID NOT NULL REFERENCES auth.users(id),
  creator_id UUID NOT NULL REFERENCES auth.users(id),
  tier VARCHAR(20) NOT NULL DEFAULT 'basic',
  price_coins INTEGER NOT NULL,
  stripe_subscription_id TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  UNIQUE(subscriber_id, creator_id)
);

-- =============================================================================
-- TABLE 17: NOTIFICATIONS
-- =============================================================================
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type notification_type NOT NULL,
  title VARCHAR(200) NOT NULL,
  body TEXT,
  data JSONB DEFAULT '{}',
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id, is_read, created_at DESC);

-- =============================================================================
-- TABLE 18: AUTOMATION RULES
-- =============================================================================
CREATE TABLE automation_rules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  creator_id UUID NOT NULL REFERENCES auth.users(id),
  name VARCHAR(100) NOT NULL,
  description TEXT,
  trigger automation_trigger NOT NULL,
  conditions JSONB NOT NULL DEFAULT '{}',
  actions JSONB NOT NULL DEFAULT '[]',
  status automation_status NOT NULL DEFAULT 'paused',
  kill_switch BOOLEAN NOT NULL DEFAULT false,
  dry_run BOOLEAN NOT NULL DEFAULT true,
  max_executions_per_hour INTEGER NOT NULL DEFAULT 100,
  execution_count BIGINT NOT NULL DEFAULT 0,
  last_executed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_automation_creator ON automation_rules(creator_id);
CREATE INDEX idx_automation_trigger ON automation_rules(trigger, status);

-- =============================================================================
-- TABLE 19: AUTOMATION EXECUTIONS
-- =============================================================================
CREATE TABLE automation_executions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  rule_id UUID NOT NULL REFERENCES automation_rules(id) ON DELETE CASCADE,
  trigger_event JSONB NOT NULL,
  actions_executed JSONB NOT NULL DEFAULT '[]',
  is_dry_run BOOLEAN NOT NULL DEFAULT false,
  success BOOLEAN NOT NULL DEFAULT true,
  error_message TEXT,
  execution_time_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_automation_exec_rule ON automation_executions(rule_id, created_at DESC);

-- =============================================================================
-- TABLE 20: REPORTS (Moderation)
-- =============================================================================
CREATE TABLE reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reporter_id UUID NOT NULL REFERENCES auth.users(id),
  target_user_id UUID REFERENCES auth.users(id),
  target_stream_id UUID REFERENCES live_streams(id),
  reason VARCHAR(100) NOT NULL,
  description TEXT,
  evidence_urls TEXT[] DEFAULT '{}',
  status report_status NOT NULL DEFAULT 'open',
  assigned_to UUID REFERENCES auth.users(id),
  resolution_note TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reports_status ON reports(status, created_at DESC);

-- =============================================================================
-- TABLE 21: BANS
-- =============================================================================
CREATE TABLE bans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  banned_by UUID NOT NULL REFERENCES auth.users(id),
  reason TEXT NOT NULL,
  ban_type VARCHAR(20) NOT NULL DEFAULT 'temporary',
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_bans_user ON bans(user_id, is_active);

-- =============================================================================
-- TABLE 22: AUDIT LOGS
-- =============================================================================
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id UUID NOT NULL REFERENCES auth.users(id),
  action VARCHAR(100) NOT NULL,
  target_type VARCHAR(50) NOT NULL,
  target_id UUID NOT NULL,
  old_values JSONB,
  new_values JSONB,
  metadata JSONB DEFAULT '{}',
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_actor ON audit_logs(actor_id, created_at DESC);
CREATE INDEX idx_audit_target ON audit_logs(target_type, target_id);
CREATE INDEX idx_audit_action ON audit_logs(action, created_at DESC);

-- =============================================================================
-- TABLE 23: LEVELS & XP CONFIG
-- =============================================================================
CREATE TABLE level_config (
  level INTEGER PRIMARY KEY,
  xp_required BIGINT NOT NULL,
  title VARCHAR(50),
  badge_url TEXT,
  perks JSONB DEFAULT '{}'
);

-- =============================================================================
-- TABLE 24: ACHIEVEMENTS
-- =============================================================================
CREATE TABLE achievements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  description TEXT,
  icon_url TEXT,
  category VARCHAR(50),
  requirement_type VARCHAR(50) NOT NULL,
  requirement_value BIGINT NOT NULL,
  xp_reward BIGINT NOT NULL DEFAULT 0,
  coin_reward INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true
);

-- =============================================================================
-- TABLE 25: USER ACHIEVEMENTS
-- =============================================================================
CREATE TABLE user_achievements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  achievement_id UUID NOT NULL REFERENCES achievements(id),
  progress BIGINT NOT NULL DEFAULT 0,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, achievement_id)
);

-- =============================================================================
-- TABLE 26: CHAT MESSAGES (Stream Chat)
-- =============================================================================
CREATE TABLE chat_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stream_id UUID NOT NULL REFERENCES live_streams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id),
  content TEXT NOT NULL,
  message_type VARCHAR(20) NOT NULL DEFAULT 'text',
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_chat_stream ON chat_messages(stream_id, created_at DESC);

-- =============================================================================
-- TABLE 27: BLOCKED USERS
-- =============================================================================
CREATE TABLE blocked_users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  blocker_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(blocker_id, blocked_id)
);

-- =============================================================================
-- TABLE 28: DEVICE TOKENS (Push Notifications)
-- =============================================================================
CREATE TABLE device_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  platform VARCHAR(10) NOT NULL, -- 'ios', 'android', 'web'
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- TABLE 29: STRIPE CONNECT ACCOUNTS
-- =============================================================================
CREATE TABLE stripe_connect_accounts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) UNIQUE,
  stripe_account_id TEXT NOT NULL UNIQUE,
  connect_status connect_status NOT NULL DEFAULT 'onboarding',
  charges_enabled BOOLEAN NOT NULL DEFAULT false,
  payouts_enabled BOOLEAN NOT NULL DEFAULT false,
  details_submitted BOOLEAN NOT NULL DEFAULT false,
  country VARCHAR(2),
  default_currency VARCHAR(3),
  onboarding_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- TABLE 30: FEE CONFIGURATIONS
-- =============================================================================
CREATE TABLE fee_configurations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(50) NOT NULL UNIQUE,
  platform_rate DECIMAL(5,4) NOT NULL DEFAULT 0.3000,
  agency_rate DECIMAL(5,4) NOT NULL DEFAULT 0.1000,
  creator_rate DECIMAL(5,4) NOT NULL DEFAULT 0.6000,
  min_withdrawal_usd INTEGER NOT NULL DEFAULT 5000, -- cents
  max_withdrawal_usd INTEGER NOT NULL DEFAULT 1000000,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK(platform_rate + agency_rate + creator_rate = 1.0000)
);

-- =============================================================================
-- TABLE 31: WEBHOOK EVENTS
-- =============================================================================
CREATE TABLE webhook_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider VARCHAR(50) NOT NULL,
  event_type VARCHAR(100) NOT NULL,
  event_id TEXT NOT NULL UNIQUE,
  payload JSONB NOT NULL,
  processed BOOLEAN NOT NULL DEFAULT false,
  error TEXT,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_webhook_unprocessed ON webhook_events(provider, processed) WHERE NOT processed;

-- =============================================================================
-- TABLE 32: STREAM HIGHLIGHTS
-- =============================================================================
CREATE TABLE stream_highlights (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stream_id UUID NOT NULL REFERENCES live_streams(id) ON DELETE CASCADE,
  timestamp_seconds INTEGER NOT NULL,
  highlight_type VARCHAR(30) NOT NULL, -- 'gift_burst', 'pk_moment', 'viewer_spike'
  metadata JSONB DEFAULT '{}',
  clip_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- TABLE 33: CREATOR ANALYTICS (Daily Rollup)
-- =============================================================================
CREATE TABLE creator_analytics_daily (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  creator_id UUID NOT NULL REFERENCES auth.users(id),
  date DATE NOT NULL,
  streams_count INTEGER NOT NULL DEFAULT 0,
  total_viewers INTEGER NOT NULL DEFAULT 0,
  unique_viewers INTEGER NOT NULL DEFAULT 0,
  peak_concurrent INTEGER NOT NULL DEFAULT 0,
  total_watch_minutes BIGINT NOT NULL DEFAULT 0,
  gifts_received_value BIGINT NOT NULL DEFAULT 0,
  new_followers INTEGER NOT NULL DEFAULT 0,
  revenue_usd INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(creator_id, date)
);

CREATE INDEX idx_analytics_creator_date ON creator_analytics_daily(creator_id, date DESC);

-- =============================================================================
-- FUNCTIONS & TRIGGERS
-- =============================================================================

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER tr_wallets_updated_at BEFORE UPDATE ON wallets FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER tr_agencies_updated_at BEFORE UPDATE ON agencies FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Prevent ledger modifications (append-only)
CREATE OR REPLACE FUNCTION prevent_ledger_modification()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Ledger entries are append-only. UPDATE and DELETE are forbidden.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_ledger_no_update BEFORE UPDATE ON ledger_entries FOR EACH ROW EXECUTE FUNCTION prevent_ledger_modification();
CREATE TRIGGER tr_ledger_no_delete BEFORE DELETE ON ledger_entries FOR EACH ROW EXECUTE FUNCTION prevent_ledger_modification();

-- Auto-create wallet on profile creation
CREATE OR REPLACE FUNCTION create_wallet_for_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO wallets (user_id) VALUES (NEW.user_id) ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_create_wallet AFTER INSERT ON profiles FOR EACH ROW EXECUTE FUNCTION create_wallet_for_user();

-- Follower count management
CREATE OR REPLACE FUNCTION update_follower_counts()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE profiles SET follower_count = follower_count + 1 WHERE user_id = NEW.following_id;
    UPDATE profiles SET following_count = following_count + 1 WHERE user_id = NEW.follower_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE profiles SET follower_count = follower_count - 1 WHERE user_id = OLD.following_id;
    UPDATE profiles SET following_count = following_count - 1 WHERE user_id = OLD.follower_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_follow_counts AFTER INSERT OR DELETE ON follows FOR EACH ROW EXECUTE FUNCTION update_follower_counts();

-- =============================================================================
-- ROW LEVEL SECURITY
-- =============================================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE withdrawals ENABLE ROW LEVEL SECURITY;
ALTER TABLE gift_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE live_streams ENABLE ROW LEVEL SECURITY;
ALTER TABLE automation_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles: public read, self write
CREATE POLICY "profiles_select_all" ON profiles FOR SELECT USING (true);
CREATE POLICY "profiles_update_own" ON profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "profiles_insert_own" ON profiles FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Wallets: owner only
CREATE POLICY "wallets_select_own" ON wallets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "wallets_update_own" ON wallets FOR UPDATE USING (auth.uid() = user_id);

-- Ledger: owner can read
CREATE POLICY "ledger_select_own" ON ledger_entries FOR SELECT
  USING (wallet_id IN (SELECT id FROM wallets WHERE user_id = auth.uid()));

-- Payments: owner only
CREATE POLICY "payments_select_own" ON payment_transactions FOR SELECT USING (auth.uid() = user_id);

-- Withdrawals: owner only
CREATE POLICY "withdrawals_select_own" ON withdrawals FOR SELECT USING (auth.uid() = user_id);

-- Gift transactions: sender or receiver
CREATE POLICY "gifts_select_involved" ON gift_transactions FOR SELECT
  USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

-- Live streams: public read, host write
CREATE POLICY "streams_select_all" ON live_streams FOR SELECT USING (true);
CREATE POLICY "streams_update_host" ON live_streams FOR UPDATE USING (auth.uid() = host_id);
CREATE POLICY "streams_insert_host" ON live_streams FOR INSERT WITH CHECK (auth.uid() = host_id);

-- Automation: owner only
CREATE POLICY "automation_select_own" ON automation_rules FOR SELECT USING (auth.uid() = creator_id);
CREATE POLICY "automation_all_own" ON automation_rules FOR ALL USING (auth.uid() = creator_id);

-- Notifications: owner only
CREATE POLICY "notifications_select_own" ON notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "notifications_update_own" ON notifications FOR UPDATE USING (auth.uid() = user_id);

-- Audit logs: admin only
CREATE POLICY "audit_select_admin" ON audit_logs FOR SELECT
  USING (EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role IN ('admin', 'super_admin')));

-- =============================================================================
-- SEED DATA
-- =============================================================================

-- Default fee configuration
INSERT INTO fee_configurations (name, platform_rate, agency_rate, creator_rate) VALUES
  ('default', 0.3000, 0.1000, 0.6000),
  ('premium_creator', 0.2500, 0.1000, 0.6500),
  ('top_creator', 0.2000, 0.1000, 0.7000);

-- Default coin packages
INSERT INTO coin_packages (name, coins, price_usd, bonus_coins, is_featured, sort_order) VALUES
  ('Starter', 100, 99, 0, false, 1),
  ('Popular', 500, 499, 50, true, 2),
  ('Value', 1000, 999, 150, false, 3),
  ('Premium', 5000, 4999, 1000, true, 4),
  ('Elite', 10000, 9999, 2500, false, 5),
  ('Whale', 50000, 49999, 15000, false, 6);

-- Default gifts
INSERT INTO gifts (name, slug, icon_url, tier, coin_cost, diamond_value, sort_order) VALUES
  ('Rose', 'rose', '/gifts/rose.png', 'free', 1, 1, 1),
  ('Heart', 'heart', '/gifts/heart.png', 'basic', 5, 3, 2),
  ('Star', 'star', '/gifts/star.png', 'basic', 10, 6, 3),
  ('Crown', 'crown', '/gifts/crown.png', 'premium', 50, 30, 4),
  ('Diamond Ring', 'diamond-ring', '/gifts/diamond-ring.png', 'premium', 100, 60, 5),
  ('Sports Car', 'sports-car', '/gifts/sports-car.png', 'luxury', 500, 300, 6),
  ('Yacht', 'yacht', '/gifts/yacht.png', 'luxury', 1000, 600, 7),
  ('Private Jet', 'private-jet', '/gifts/private-jet.png', 'legendary', 5000, 3000, 8),
  ('Castle', 'castle', '/gifts/castle.png', 'legendary', 10000, 6000, 9),
  ('Universe', 'universe', '/gifts/universe.png', 'legendary', 50000, 30000, 10);

-- Level config
INSERT INTO level_config (level, xp_required, title) VALUES
  (1, 0, 'Newcomer'),
  (2, 100, 'Regular'),
  (3, 500, 'Active'),
  (4, 1500, 'Enthusiast'),
  (5, 5000, 'Star'),
  (10, 25000, 'Legend'),
  (20, 100000, 'Icon'),
  (50, 1000000, 'Mythic');

-- Initialize platform wallet
INSERT INTO platform_wallet (balance_usd, balance_coins, balance_diamonds) VALUES (0, 0, 0);
