import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2024-06-20' });

export async function POST(req: NextRequest) {
  const payload = await req.text();
  const sig = req.headers.get('stripe-signature')!;

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

  await db.from('webhook_events').insert({
    provider: 'stripe',
    event_type: event.type,
    event_id: event.id,
    payload: event.data,
  });

  switch (event.type) {
    case 'payment_intent.succeeded': {
      const pi = event.data.object as Stripe.PaymentIntent;
      await db.from('payment_transactions').update({
        status: 'completed',
        stripe_charge_id: pi.latest_charge as string,
      }).eq('stripe_payment_intent_id', pi.id);
      if (pi.metadata.user_id && pi.metadata.coins) {
        const totalCoins = parseInt(pi.metadata.coins) + parseInt(pi.metadata.bonus_coins || '0');
        await db.rpc('credit_coins', { p_user_id: pi.metadata.user_id, p_amount: totalCoins });
      }
      break;
    }
    case 'account.updated': {
      const account = event.data.object as Stripe.Account;
      let status = 'onboarding';
      if (account.charges_enabled && account.payouts_enabled) status = 'active';
      else if (account.details_submitted) status = 'pending_verification';
      await db.from('stripe_connect_accounts').update({
        connect_status: status,
        charges_enabled: account.charges_enabled,
        payouts_enabled: account.payouts_enabled,
      }).eq('stripe_account_id', account.id);
      break;
    }
  }

  await db.from('webhook_events').update({ processed: true, processed_at: new Date().toISOString() }).eq('event_id', event.id);
  return NextResponse.json({ received: true });
}
