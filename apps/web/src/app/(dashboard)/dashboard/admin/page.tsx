'use client';

import React, { useState } from 'react';

export default function AdminConsolePage() {
  const [activeSection, setActiveSection] = useState('overview');

  return (
    <div className="min-h-screen bg-black text-white">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <h1 className="text-xl font-bold">🛡️ Admin Operations Console</h1>
        <div className="flex items-center gap-4">
          <span className="px-3 py-1 bg-emerald-500/20 text-emerald-400 rounded-full text-xs font-bold">System Healthy</span>
          <span className="px-3 py-1 bg-red-500/20 text-red-400 rounded-full text-xs font-bold cursor-pointer hover:bg-red-500/30">
            🚨 Global Kill Switch
          </span>
        </div>
      </header>

      <div className="flex">
        <aside className="w-56 border-r border-gray-800 p-4">
          <nav className="space-y-1">
            {[
              { id: 'overview', label: 'Overview', icon: '📊' },
              { id: 'users', label: 'Users', icon: '👥' },
              { id: 'streams', label: 'Streams', icon: '🎬' },
              { id: 'payments', label: 'Payments', icon: '💳' },
              { id: 'moderation', label: 'Moderation', icon: '🛡️' },
              { id: 'automation', label: 'Automation', icon: '⚡' },
              { id: 'audit', label: 'Audit Log', icon: '📋' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveSection(item.id)}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${
                  activeSection === item.id ? 'bg-purple-500/20 text-purple-300' : 'text-gray-400 hover:text-white hover:bg-gray-800'
                }`}
              >
                {item.icon} {item.label}
              </button>
            ))}
          </nav>
        </aside>

        <main className="flex-1 p-8">
          {activeSection === 'overview' && (
            <div>
              <h2 className="text-2xl font-bold mb-6">Platform Overview</h2>
              <div className="grid grid-cols-4 gap-4 mb-8">
                <StatCard label="Active Users" value="23,456" change="+5.2%" />
                <StatCard label="Live Streams" value="142" change="+12" />
                <StatCard label="Revenue Today" value="$12,340" change="+18%" />
                <StatCard label="Open Reports" value="7" change="-3" />
              </div>
              <div className="grid grid-cols-2 gap-6">
                <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
                  <h3 className="font-bold mb-4">Platform Treasury</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between"><span className="text-gray-400">Platform USD</span><span className="font-bold">$1,234,567</span></div>
                    <div className="flex justify-between"><span className="text-gray-400">Pending Transfers</span><span className="font-bold text-yellow-400">$23,450</span></div>
                    <div className="flex justify-between"><span className="text-gray-400">Stripe Balance</span><span className="font-bold text-emerald-400">$89,100</span></div>
                  </div>
                </div>
                <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
                  <h3 className="font-bold mb-4">System Health</h3>
                  <div className="space-y-3">
                    <HealthItem label="API" status="healthy" />
                    <HealthItem label="LiveKit" status="healthy" />
                    <HealthItem label="Stripe Webhooks" status="healthy" />
                    <HealthItem label="Supabase" status="healthy" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeSection === 'audit' && (
            <div>
              <h2 className="text-2xl font-bold mb-6">Audit Log</h2>
              <div className="space-y-2">
                {[
                  { actor: 'admin@rtv', action: 'user.ban', target: 'spammer123', time: '5 min ago' },
                  { actor: 'system', action: 'automation.kill_switch', target: 'rule_456', time: '12 min ago' },
                  { actor: 'admin@rtv', action: 'stream.terminate', target: 'stream_789', time: '1 hour ago' },
                  { actor: 'system', action: 'payment.refund', target: 'tx_abc', time: '2 hours ago' },
                ].map((log, i) => (
                  <div key={i} className="flex items-center gap-4 bg-gray-900/50 border border-gray-800 rounded-lg p-3 text-sm">
                    <span className="text-gray-500 w-24">{log.time}</span>
                    <span className="text-purple-400 font-mono">{log.actor}</span>
                    <span className="text-yellow-400 font-mono">{log.action}</span>
                    <span className="text-gray-300">{log.target}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function StatCard({ label, value, change }: { label: string; value: string; change: string }) {
  const isPositive = change.startsWith('+');
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <p className="text-gray-400 text-xs">{label}</p>
      <p className="text-xl font-bold mt-1">{value}</p>
      <p className={`text-xs mt-1 ${isPositive ? 'text-emerald-400' : 'text-red-400'}`}>{change}</p>
    </div>
  );
}

function HealthItem({ label, status }: { label: string; status: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-gray-300 text-sm">{label}</span>
      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
        status === 'healthy' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
      }`}>
        {status === 'healthy' ? '✓' : '✗'} {status}
      </span>
    </div>
  );
}
