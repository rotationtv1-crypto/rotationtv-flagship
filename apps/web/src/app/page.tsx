import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="min-h-screen flex flex-col">
      {/* Hero */}
      <section className="flex-1 flex items-center justify-center px-4">
        <div className="text-center max-w-4xl">
          <h1 className="text-6xl md:text-8xl font-black gradient-text mb-6">
            RotationTV
          </h1>
          <p className="text-xl md:text-2xl text-gray-400 mb-8 max-w-2xl mx-auto">
            Go live. Battle creators. Send gifts. The next generation live streaming platform.
          </p>
          <div className="flex gap-4 justify-center">
            <Link href="/explore" className="inline-flex items-center px-8 py-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-xl text-lg font-bold hover:from-purple-700 hover:to-pink-700 transition-all shadow-lg shadow-purple-500/25">
              Explore Streams
            </Link>
            <Link href="/studio" className="inline-flex items-center px-8 py-4 bg-gray-800 border border-gray-700 rounded-xl text-lg font-bold hover:bg-gray-700 transition-all">
              Go Live
            </Link>
          </div>
        </div>
      </section>
      
      {/* Stats */}
      <section className="border-t border-gray-800 py-12">
        <div className="max-w-6xl mx-auto px-4 grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          <div><p className="text-3xl font-black text-purple-400">50K+</p><p className="text-gray-500 text-sm">Active Creators</p></div>
          <div><p className="text-3xl font-black text-pink-400">2M+</p><p className="text-gray-500 text-sm">Monthly Viewers</p></div>
          <div><p className="text-3xl font-black text-orange-400">$10M+</p><p className="text-gray-500 text-sm">Creator Earnings</p></div>
          <div><p className="text-3xl font-black text-emerald-400">99.9%</p><p className="text-gray-500 text-sm">Uptime</p></div>
        </div>
      </section>
    </main>
  );
}
