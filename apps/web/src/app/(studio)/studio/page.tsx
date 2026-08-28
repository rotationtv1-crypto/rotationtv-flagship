'use client';

import React, { useState } from 'react';

type StreamMode = 'solo' | 'pk_battle' | 'panel' | 'audio_room';

export default function StudioPage() {
  const [mode, setMode] = useState<StreamMode>('solo');
  const [title, setTitle] = useState('');
  const [isLive, setIsLive] = useState(false);
  const [activeFilter, setActiveFilter] = useState<string | null>(null);

  const filters = [
    { id: 'beauty', name: 'Beauty', icon: '✨' },
    { id: 'cat-ears', name: 'Cat Ears', icon: '🐱' },
    { id: 'crown', name: 'Crown', icon: '👑' },
    { id: 'blur-bg', name: 'Blur BG', icon: '🌫️' },
    { id: 'bunny', name: 'Bunny', icon: '🐰' },
  ];

  const modes: { value: StreamMode; label: string; icon: string }[] = [
    { value: 'solo', label: 'Solo', icon: '🎬' },
    { value: 'pk_battle', label: 'PK Battle', icon: '⚔️' },
    { value: 'panel', label: 'Panel', icon: '👥' },
    { value: 'audio_room', label: 'Audio', icon: '🎙️' },
  ];

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <h1 className="text-xl font-bold gradient-text">Studio Control Panel</h1>
        <div className="flex items-center gap-4">
          {isLive && <span className="px-3 py-1 bg-red-600 rounded-full text-sm font-bold animate-pulse">● LIVE</span>}
          <button
            onClick={() => setIsLive(!isLive)}
            className={`px-6 py-2 rounded-xl font-bold transition-all ${
              isLive ? 'bg-red-600 hover:bg-red-700' : 'bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700'
            }`}
          >
            {isLive ? 'End Stream' : 'Go Live'}
          </button>
        </div>
      </header>

      <div className="grid grid-cols-12 gap-0 h-[calc(100vh-73px)]">
        {/* Video Preview */}
        <div className="col-span-8 relative bg-gray-950 flex items-center justify-center">
          <div className="aspect-[9/16] max-h-full w-auto bg-gradient-to-br from-gray-900 to-gray-800 rounded-2xl overflow-hidden relative">
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center">
                <div className="text-6xl mb-4">📷</div>
                <p className="text-gray-400">Camera Preview</p>
                {activeFilter && <p className="text-purple-400 text-sm mt-2">Filter: {filters.find(f => f.id === activeFilter)?.name}</p>}
              </div>
            </div>
            {/* Stream Mode Indicator */}
            <div className="absolute top-4 left-4 bg-black/60 backdrop-blur rounded-lg px-3 py-1 text-sm">
              {modes.find(m => m.value === mode)?.icon} {modes.find(m => m.value === mode)?.label}
            </div>
          </div>
        </div>

        {/* Control Panel */}
        <div className="col-span-4 border-l border-gray-800 overflow-y-auto">
          <div className="p-6 space-y-6">
            {/* Stream Title */}
            <div>
              <label className="text-sm text-gray-400 mb-2 block">Stream Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What's today's stream about?"
                className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-xl focus:border-purple-500 focus:outline-none"
              />
            </div>

            {/* Stream Mode */}
            <div>
              <label className="text-sm text-gray-400 mb-2 block">Stream Mode</label>
              <div className="grid grid-cols-2 gap-2">
                {modes.map((m) => (
                  <button
                    key={m.value}
                    onClick={() => setMode(m.value)}
                    className={`p-3 rounded-xl border text-center transition-all ${
                      mode === m.value
                        ? 'border-purple-500 bg-purple-500/20 text-purple-300'
                        : 'border-gray-700 bg-gray-800 hover:border-gray-600'
                    }`}
                  >
                    <div className="text-xl mb-1">{m.icon}</div>
                    <div className="text-xs">{m.label}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Face Filters */}
            <div>
              <label className="text-sm text-gray-400 mb-2 block">Face Filters</label>
              <div className="flex flex-wrap gap-2">
                {filters.map((filter) => (
                  <button
                    key={filter.id}
                    onClick={() => setActiveFilter(activeFilter === filter.id ? null : filter.id)}
                    className={`px-3 py-2 rounded-lg border text-sm transition-all ${
                      activeFilter === filter.id
                        ? 'border-purple-500 bg-purple-500/20'
                        : 'border-gray-700 bg-gray-800 hover:border-gray-600'
                    }`}
                  >
                    {filter.icon} {filter.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Stats */}
            {isLive && (
              <div className="bg-gray-800/50 rounded-xl p-4 border border-gray-700">
                <h3 className="text-sm text-gray-400 mb-3">Live Stats</h3>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-lg font-bold text-white">0</p>
                    <p className="text-xs text-gray-500">Viewers</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-yellow-400">0</p>
                    <p className="text-xs text-gray-500">Gifts</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-emerald-400">0:00</p>
                    <p className="text-xs text-gray-500">Duration</p>
                  </div>
                </div>
              </div>
            )}

            {/* PK Battle Controls */}
            {mode === 'pk_battle' && (
              <div className="bg-orange-500/10 border border-orange-500/30 rounded-xl p-4">
                <h3 className="text-sm text-orange-400 font-bold mb-2">⚔️ PK Battle Mode</h3>
                <p className="text-xs text-gray-400 mb-3">Challenge another creator to a gift battle!</p>
                <button className="w-full py-2 bg-orange-600 hover:bg-orange-700 rounded-lg text-sm font-bold transition-all">
                  Find Opponent
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
