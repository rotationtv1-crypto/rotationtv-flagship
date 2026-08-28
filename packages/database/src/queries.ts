// Core database query helpers
export const QUERIES = {
  getProfile: `SELECT * FROM profiles WHERE user_id = $1`,
  getWallet: `SELECT * FROM wallets WHERE user_id = $1`,
  getActiveStreams: `SELECT * FROM live_streams WHERE status = 'live' ORDER BY viewer_count DESC`,
  getLedgerEntries: `SELECT * FROM ledger_entries WHERE wallet_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
  getGifts: `SELECT * FROM gifts WHERE is_active = true ORDER BY sort_order`,
  getPKMatches: `SELECT * FROM pk_matches WHERE stream_id = $1`,
} as const;
