import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2024-06-20' });

export async function POST(req: NextRequest) {
  const { userId, packageId } = await req.json();
  if (!userId || !packageId) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

  const { data: pkg } = await db.from('coin_packages').select('*').eq('id', packageId).eq('is_active', true).single();
  if (!pkg) return NextResponse.json({ error: 'Package not found' }, { status: 404 });

  const intent = await stripe.paymentIntents.create({
    amount: pkg.price_usd,
    currency: 'usd',
    metadata: { user_id: userId, package_id: packageId, coins: pkg.coins.toString(), bonus_coins: pkg.bonus_coins.toString() },
    automatic_payment_methods: { enabled: true },
  });

  await db.from('payment_transactions').insert({
    user_id: userId,
    package_id: packageId,
    amount_usd: pkg.price_usd,
    stripe_payment_intent_id: intent.id,
    status: 'pending',
  });

  return NextResponse.json({ clientSecret: intent.client_secret });
}
