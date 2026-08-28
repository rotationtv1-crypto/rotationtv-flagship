import { create } from 'zustand';
import type { LiveStream } from '@rotationtv/types';

interface StreamState {
  currentStream: LiveStream | null;
  viewerCount: number;
  isLive: boolean;
  gifts: Array<{ id: string; giftName: string; senderName: string; quantity: number; comboCount: number; iconUrl: string }>;
  setStream: (stream: LiveStream | null) => void;
  setViewerCount: (count: number) => void;
  addGift: (gift: StreamState['gifts'][0]) => void;
  clearGifts: () => void;
}

export const useStreamStore = create<StreamState>((set) => ({
  currentStream: null,
  viewerCount: 0,
  isLive: false,
  gifts: [],
  setStream: (stream) => set({ currentStream: stream, isLive: stream?.status === 'live' }),
  setViewerCount: (count) => set({ viewerCount: count }),
  addGift: (gift) => set((state) => ({ gifts: [...state.gifts.slice(-20), gift] })),
  clearGifts: () => set({ gifts: [] }),
}));
