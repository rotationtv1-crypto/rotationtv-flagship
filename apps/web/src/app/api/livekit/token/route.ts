import { NextRequest, NextResponse } from 'next/server';
import { AccessToken } from 'livekit-server-sdk';

export async function POST(req: NextRequest) {
  const { roomName, participantName, participantId, role } = await req.json();
  if (!roomName || !participantId) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });

  const token = new AccessToken(process.env.LIVEKIT_API_KEY!, process.env.LIVEKIT_API_SECRET!, {
    identity: participantId,
    name: participantName || participantId,
  });

  const canPublish = ['host', 'pk_challenger', 'panel_guest'].includes(role);
  token.addGrant({ room: roomName, roomJoin: true, canPublish, canSubscribe: true, canPublishData: true });

  return NextResponse.json({ token: await token.toJwt() });
}
