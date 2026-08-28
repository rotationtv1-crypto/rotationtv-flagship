import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { StreamMode } from '@rotationtv/types';

export interface LiveKitConfig {
  apiKey: string;
  apiSecret: string;
  wsUrl: string;
}

export interface RoomOptions {
  streamId: string;
  hostId: string;
  mode: StreamMode;
  maxParticipants?: number;
}

export interface TokenOptions {
  roomName: string;
  participantName: string;
  participantId: string;
  canPublish: boolean;
  canSubscribe: boolean;
  metadata?: string;
}

/**
 * LiveKit Studio Service
 * Manages rooms for Solo, PK Battle, Panel, and Audio Room modes
 */
export class LiveKitService {
  private roomService: RoomServiceClient;

  constructor(
    private readonly config: LiveKitConfig,
    private readonly db: SupabaseClient
  ) {
    this.roomService = new RoomServiceClient(config.wsUrl, config.apiKey, config.apiSecret);
  }

  /**
   * Create a room for a live stream
   */
  async createRoom(options: RoomOptions): Promise<{ roomId: string; hostToken: string }> {
    const roomName = `rtv_${options.mode}_${options.streamId}`;
    const maxParticipants = this.getMaxParticipants(options.mode, options.maxParticipants);

    await this.roomService.createRoom({
      name: roomName,
      emptyTimeout: 300, // 5 min empty timeout
      maxParticipants,
      metadata: JSON.stringify({
        streamId: options.streamId,
        mode: options.mode,
        hostId: options.hostId,
      }),
    });

    // Generate host token
    const hostToken = this.generateToken({
      roomName,
      participantName: options.hostId,
      participantId: options.hostId,
      canPublish: true,
      canSubscribe: true,
      metadata: JSON.stringify({ role: 'host', streamId: options.streamId }),
    });

    // Update stream record
    await this.db.from('live_streams').update({
      room_id: roomName,
      status: 'live',
      started_at: new Date().toISOString(),
    }).eq('id', options.streamId);

    return { roomId: roomName, hostToken };
  }

  /**
   * Generate viewer token (subscribe only)
   */
  generateViewerToken(roomName: string, userId: string, username: string): string {
    return this.generateToken({
      roomName,
      participantName: username,
      participantId: userId,
      canPublish: false,
      canSubscribe: true,
      metadata: JSON.stringify({ role: 'viewer' }),
    });
  }

  /**
   * Generate PK challenger token (publish + subscribe)
   */
  generatePKToken(roomName: string, userId: string, username: string): string {
    return this.generateToken({
      roomName,
      participantName: username,
      participantId: userId,
      canPublish: true,
      canSubscribe: true,
      metadata: JSON.stringify({ role: 'pk_challenger' }),
    });
  }

  /**
   * Generate panel guest token
   */
  generatePanelGuestToken(roomName: string, userId: string, username: string): string {
    return this.generateToken({
      roomName,
      participantName: username,
      participantId: userId,
      canPublish: true,
      canSubscribe: true,
      metadata: JSON.stringify({ role: 'panel_guest' }),
    });
  }

  /**
   * End a room/stream
   */
  async endRoom(streamId: string): Promise<void> {
    const { data: stream } = await this.db
      .from('live_streams')
      .select('room_id')
      .eq('id', streamId)
      .single();

    if (stream?.room_id) {
      await this.roomService.deleteRoom(stream.room_id);
    }

    await this.db.from('live_streams').update({
      status: 'ended',
      ended_at: new Date().toISOString(),
    }).eq('id', streamId);
  }

  /**
   * Get active participants in a room
   */
  async getParticipants(roomName: string) {
    return this.roomService.listParticipants(roomName);
  }

  /**
   * Mute/unmute a participant (moderation)
   */
  async muteParticipant(roomName: string, participantId: string, trackSid: string, muted: boolean): Promise<void> {
    await this.roomService.mutePublishedTrack(roomName, participantId, trackSid, muted);
  }

  /**
   * Remove participant from room
   */
  async removeParticipant(roomName: string, participantId: string): Promise<void> {
    await this.roomService.removeParticipant(roomName, participantId);
  }

  private generateToken(options: TokenOptions): string {
    const token = new AccessToken(this.config.apiKey, this.config.apiSecret, {
      identity: options.participantId,
      name: options.participantName,
      metadata: options.metadata,
    });

    token.addGrant({
      room: options.roomName,
      roomJoin: true,
      canPublish: options.canPublish,
      canSubscribe: options.canSubscribe,
      canPublishData: true,
    });

    return token.toJwt();
  }

  private getMaxParticipants(mode: StreamMode, custom?: number): number {
    if (custom) return custom;
    switch (mode) {
      case 'solo': return 10000;
      case 'pk_battle': return 10000;
      case 'panel': return 12; // host + 11 guests
      case 'audio_room': return 50;
      default: return 10000;
    }
  }
}
