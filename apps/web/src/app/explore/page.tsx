import React from 'react';

const MOCK_STREAMS = [
  { id: '1', title: 'Late Night Vibes', host: 'StarGirl', viewers: 12500, mode: 'solo', isLive: true },
  { id: '2', title: 'PK Battle: Who Wins?', host: 'KingCrypto', viewers: 8900, mode: 'pk_battle', isLive: true },
  { id: '3', title: 'Chill & Chat', host: 'MoonWalker', viewers: 5600, mode: 'solo', isLive: true },
  { id: '4', title: 'Panel: Crypto Talk', host: 'TechBro', viewers: 3200, mode: 'panel', isLive: true },
  { id: '5', title: 'Singing Session', host: 'VocalQueen', viewers: 15000, mode: 'solo', isLive: true },
  { id: '6', title: 'Gaming PK', host: 'ProGamer', viewers: 7800, mode: 'pk_battle', isLive: true },
];

export default function ExplorePage() {
  return (
    <div className="min-h-screen bg-black text-white">
      <header className="border-b border-gray-800 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <h1 className="text-2xl font-black gradient-text">RotationTV</h1>
          <nav className="flex items-center gap-6">
            <a href="/explore" className="text-white font-medium">Explore</a>
            <a href="/studio" className="text-gray-400 hover:text-white">Studio</a>
            <a href="/dashboard" className="text-gray-400 hover:text-white">Dashboard</a>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Categories */}
        <div className="flex gap-3 mb-8 overflow-x-auto pb-2">
          {['All', 'PK Battles', 'Music', 'Gaming', 'Chat', 'Panels'].map((cat) => (
            <button key={cat} className={`px-4 py-2 rounded-full whitespace-nowrap text-sm font-medium ${cat === 'All' ? 'bg-purple-600 text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'}`}>
              {cat}
            </button>
          ))}
        </div>

        {/* Featured */}
        <section className="mb-10">
          <h2 className="text-lg font-bold mb-4">🔥 Trending Now</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
            {MOCK_STREAMS.map((stream) => (
              <div key={stream.id} className="rounded-2xl overflow-hidden bg-gray-900 border border-gray-800 hover:border-purple-500/50 transition-all cursor-pointer group">
                <div className="relative aspect-[9/16] max-h-[240px] bg-gradient-to-br from-purple-900/50 to-pink-900/50">
                  <div className="absolute top-2 left-2 flex gap-1">
                    <span className="px-2 py-0.5 bg-red-600 rounded-full text-[10px] font-bold animate-pulse">LIVE</span>
                    {stream.mode === 'pk_battle' && <span className="px-2 py-0.5 bg-gradient-to-r from-orange-500 to-red-500 rounded-full text-[10px] font-bold">PK</span>}
                  </div>
                  <div className="absolute top-2 right-2 bg-black/60 rounded-full px-2 py-0.5 text-[10px] text-white">
                    👁 {(stream.viewers / 1000).toFixed(1)}K
                  </div>
                  <div className="absolute bottom-2 left-2 right-2">
                    <p className="text-white text-xs font-medium truncate">{stream.title}</p>
                  </div>
                </div>
                <div className="p-2 flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 flex items-center justify-center text-xs font-bold">
                    {stream.host.charAt(0)}
                  </div>
                  <span className="text-gray-400 text-xs truncate">{stream.host}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
