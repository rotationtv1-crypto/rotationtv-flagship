-- Ledger RPC Functions for atomic operations

-- Record a ledger entry atomically
CREATE OR REPLACE FUNCTION ledger_record_entry(
  p_wallet_id UUID,
  p_entry_type ledger_entry_type,
  p_category ledger_category,
  p_amount BIGINT,
  p_currency VARCHAR(10),
  p_reference_id UUID DEFAULT NULL,
  p_reference_type VARCHAR(50) DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}',
  p_idempotency_key VARCHAR(255) DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
  v_balance BIGINT;
  v_entry_id UUID;
  v_wallet RECORD;
BEGIN
  -- Lock wallet row
  SELECT * INTO v_wallet FROM wallets WHERE id = p_wallet_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wallet not found: %', p_wallet_id;
  END IF;

  -- Calculate new balance
  IF p_currency = 'coins' THEN
    IF p_entry_type = 'debit' THEN
      v_balance := v_wallet.balance_coins - p_amount;
      IF v_balance < 0 THEN RAISE EXCEPTION 'Insufficient coin balance'; END IF;
      UPDATE wallets SET balance_coins = v_balance, lifetime_spent = lifetime_spent + p_amount WHERE id = p_wallet_id;
    ELSE
      v_balance := v_wallet.balance_coins + p_amount;
      UPDATE wallets SET balance_coins = v_balance, lifetime_earned = lifetime_earned + p_amount WHERE id = p_wallet_id;
    END IF;
  ELSIF p_currency = 'diamonds' THEN
    IF p_entry_type = 'debit' OR p_entry_type = 'hold' THEN
      v_balance := v_wallet.balance_diamonds - p_amount;
      IF v_balance < 0 THEN RAISE EXCEPTION 'Insufficient diamond balance'; END IF;
      IF p_entry_type = 'hold' THEN
        UPDATE wallets SET balance_diamonds = v_balance, held_amount = held_amount + p_amount WHERE id = p_wallet_id;
      ELSE
        UPDATE wallets SET balance_diamonds = v_balance, lifetime_spent = lifetime_spent + p_amount WHERE id = p_wallet_id;
      END IF;
    ELSIF p_entry_type = 'release' THEN
      v_balance := v_wallet.balance_diamonds + p_amount;
      UPDATE wallets SET balance_diamonds = v_balance, held_amount = held_amount - p_amount WHERE id = p_wallet_id;
    ELSE
      v_balance := v_wallet.balance_diamonds + p_amount;
      UPDATE wallets SET balance_diamonds = v_balance, lifetime_earned = lifetime_earned + p_amount WHERE id = p_wallet_id;
    END IF;
  ELSIF p_currency = 'USD' THEN
    IF p_entry_type = 'debit' THEN
      v_balance := v_wallet.balance_usd - p_amount;
      IF v_balance < 0 THEN RAISE EXCEPTION 'Insufficient USD balance'; END IF;
      UPDATE wallets SET balance_usd = v_balance WHERE id = p_wallet_id;
    ELSE
      v_balance := v_wallet.balance_usd + p_amount;
      UPDATE wallets SET balance_usd = v_balance WHERE id = p_wallet_id;
    END IF;
  END IF;

  -- Insert ledger entry
  INSERT INTO ledger_entries (
    wallet_id, entry_type, category, amount, currency,
    balance_after, reference_id, reference_type, metadata, idempotency_key
  ) VALUES (
    p_wallet_id, p_entry_type, p_category, p_amount, p_currency,
    v_balance, p_reference_id, p_reference_type, p_metadata,
    COALESCE(p_idempotency_key, uuid_generate_v4()::text)
  ) RETURNING id INTO v_entry_id;

  RETURN json_build_object('id', v_entry_id, 'balance_after', v_balance);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Credit coins helper
CREATE OR REPLACE FUNCTION credit_coins(p_user_id UUID, p_amount BIGINT)
RETURNS VOID AS $$
BEGIN
  UPDATE wallets SET
    balance_coins = balance_coins + p_amount,
    lifetime_earned = lifetime_earned + p_amount
  WHERE user_id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Increment stream gifts
CREATE OR REPLACE FUNCTION increment_stream_gifts(p_stream_id UUID, p_value BIGINT)
RETURNS VOID AS $$
BEGIN
  UPDATE live_streams SET gifts_value = gifts_value + p_value WHERE id = p_stream_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get user stats for leaderboard
CREATE OR REPLACE FUNCTION get_top_gifters(p_stream_id UUID, p_limit INTEGER DEFAULT 10)
RETURNS TABLE(user_id UUID, username VARCHAR, total_value BIGINT) AS $$
BEGIN
  RETURN QUERY
  SELECT gt.sender_id, p.username, SUM(gt.diamond_value)::BIGINT as total_value
  FROM gift_transactions gt
  JOIN profiles p ON p.user_id = gt.sender_id
  WHERE gt.stream_id = p_stream_id
  GROUP BY gt.sender_id, p.username
  ORDER BY total_value DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
