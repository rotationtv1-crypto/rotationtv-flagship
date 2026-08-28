import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2024-06-20' });

export async function POST(req: NextRequest) {
  const { userId, email, country } = await req.json();
  if (!userId || !email) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://rotationtv.com';

  const account = await stripe.accounts.create({
    type: 'express',
    email,
    country: country || 'US',
    capabilities: { transfers: { requested: true } },
    metadata: { user_id: userId, platform: 'rotationtv' },
  });

  const accountLink = await stripe.accountLinks.create({
    account: account.id,
    refresh_url: `${baseUrl}/connect/refresh`,
    return_url: `${baseUrl}/connect/complete`,
    type: 'account_onboarding',
  });

  await db.from('stripe_connect_accounts').upsert({
    user_id: userId,
    stripe_account_id: account.id,
    connect_status: 'onboarding',
    country: country || 'US',
  });

  return NextResponse.json({ accountId: account.id, onboardingUrl: accountLink.url });
}
