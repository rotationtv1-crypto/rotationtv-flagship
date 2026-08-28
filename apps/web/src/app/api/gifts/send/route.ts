import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { GiftService } from '@rotationtv/gifts';

export async function POST(req: NextRequest) {
  const { senderId, receiverId, giftId, streamId, quantity, comboCount } = await req.json();
  if (!senderId || !receiverId || !giftId) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const giftService = new GiftService(db);

  try {
    const result = await giftService.sendGift({ senderId, receiverId, giftId, streamId: streamId || null, quantity: quantity || 1, comboCount });
    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.code === 'INSUFFICIENT_BALANCE' ? 402 : 400 });
  }
}
