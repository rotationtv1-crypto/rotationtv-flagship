'use client';

import React, { useState } from 'react';

const PAYPAL_ANALYTICS_URL = 'https://xynkgaxfwvpcixissxdz.supabase.co/functions/v1/paypal-click';
const PAYPAL_PUBLIC_KEY = 'sb_publishable_LFK-qnChH0b4IXqnsG8AAw_S1k6Ov5C';
const trackPayPalClick = (source: string) => void fetch(PAYPAL_ANALYTICS_URL, { method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer', headers: { Authorization: `Bearer ${PAYPAL_PUBLIC_KEY}`, apikey: PAYPAL_PUBLIC_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ source }) }).catch(() => undefined);

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState('overview');

  const tabs = [
    { id: 'overview', label: 'Overview', icon: '📊' },
    { id: 'earnings', label: 'Earnings', icon: '💰' },
    { id: 'streams', label: 'Streams', icon: '🎬' },
    { id: 'automation', label: 'Automation', icon: '⚡' },
    { id: 'wallet', label: 'Wallet', icon: '👛' },
  ];

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Sidebar */}
      <div className="flex">
        <aside className="w-64 border-r border-gray-800 min-h-screen p-4">
          <h1 className="text-xl font-black gradient-text mb-8">RotationTV</h1>
          <nav className="space-y-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-all ${
                  activeTab === tab.id
                    ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                    : 'text-gray-400 hover:text-white hover:bg-gray-800'
                }`}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
          <a href="https://www.paypal.com/ncp/payment/H95MBHNEBTA5Q" target="_blank" rel="noopener noreferrer" onClick={() => trackPayPalClick('rotationtv_flagship')} className="mt-6 flex items-center justify-center rounded-xl bg-[#0070ba] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[#005ea6]">Pay with PayPal ↗</a>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-8">
          {activeTab === 'overview' && <OverviewPanel />}
          {activeTab === 'earnings' && <EarningsPanel />}
          {activeTab === 'automation' && <AutomationPanel />}
          {activeTab === 'wallet' && <WalletPanel />}
        </main>
      </div>
    </div>
  );
}

function OverviewPanel() {
  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Dashboard Overview</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Earnings', value: '💎 45,230', change: '+12%', color: 'emerald' },
          { label: 'Followers', value: '12.5K', change: '+340', color: 'purple' },
          { label: 'Stream Hours', value: '156h', change: '+8h', color: 'blue' },
          { label: 'Avg Viewers', value: '2,340', change: '+15%', color: 'pink' },
        ].map((stat) => (
          <div key={stat.label} className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
            <p className="text-gray-400 text-sm">{stat.label}</p>
            <p className="text-2xl font-bold mt-1">{stat.value}</p>
            <p className={`text-xs mt-1 text-${stat.color}-400`}>{stat.change} this week</p>
          </div>
        ))}
      </div>

      {/* Revenue Split Preview */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
        <h3 className="font-bold mb-4">Revenue Split (Last 7 Days)</h3>
        <div className="h-4 rounded-full overflow-hidden flex mb-4">
          <div className="bg-emerald-500" style={{ width: '60%' }} />
          <div className="bg-blue-500" style={{ width: '10%' }} />
          <div className="bg-purple-500" style={{ width: '30%' }} />
        </div>
        <div className="grid grid-cols-3 gap-4 text-center text-sm">
          <div><span className="text-emerald-400 font-bold">60%</span> You</div>
          <div><span className="text-blue-400 font-bold">10%</span> Agency</div>
          <div><span className="text-purple-400 font-bold">30%</span> Platform</div>
        </div>
      </div>
    </div>
  );
}

function EarningsPanel() {
  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Earnings & Payouts</h2>
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <p className="text-gray-400 text-sm">Available Balance</p>
          <p className="text-3xl font-bold text-emerald-400 mt-1">💎 27,138</p>
          <p className="text-xs text-gray-500 mt-1">≈ $271.38 USD</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <p className="text-gray-400 text-sm">Pending</p>
          <p className="text-3xl font-bold text-yellow-400 mt-1">💎 5,000</p>
          <p className="text-xs text-gray-500 mt-1">Processing withdrawal</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <p className="text-gray-400 text-sm">Lifetime Earned</p>
          <p className="text-3xl font-bold text-purple-400 mt-1">💎 452,300</p>
          <p className="text-xs text-gray-500 mt-1">≈ $4,523.00 USD</p>
        </div>
      </div>
      <button className="px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 rounded-xl font-bold hover:from-emerald-700 hover:to-teal-700 transition-all">
        Request Withdrawal
      </button>
    </div>
  );
}

function AutomationPanel() {
  const rules = [
    { id: '1', name: 'Thank top gifter', trigger: 'gift_received', status: 'active', executions: 234 },
    { id: '2', name: 'Welcome new followers', trigger: 'follower_milestone', status: 'active', executions: 1892 },
    { id: '3', name: 'Auto-pin top message', trigger: 'gift_received', status: 'paused', executions: 56 },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Automation Rules</h2>
        <button className="px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded-xl text-sm font-bold">+ New Rule</button>
      </div>
      <div className="space-y-3">
        {rules.map((rule) => (
          <div key={rule.id} className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="font-medium">{rule.name}</p>
              <p className="text-xs text-gray-500">Trigger: {rule.trigger} • {rule.executions} executions</p>
            </div>
            <div className="flex items-center gap-3">
              <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                rule.status === 'active' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-yellow-500/20 text-yellow-400'
              }`}>
                {rule.status}
              </span>
              <button className="text-red-400 hover:text-red-300 text-xs">Kill Switch</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function WalletPanel() {
  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Wallet</h2>
      <div className="grid grid-cols-2 gap-4 mb-8">
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <p className="text-gray-400 text-sm">🪙 Coins (Spending)</p>
          <p className="text-3xl font-bold text-yellow-400 mt-1">1,250</p>
          <a href="https://www.paypal.com/ncp/payment/H95MBHNEBTA5Q" target="_blank" rel="noopener noreferrer" onClick={() => trackPayPalClick('rotationtv_flagship')} className="mt-3 inline-flex px-4 py-2 bg-[#0070ba] hover:bg-[#005ea6] rounded-lg text-sm font-bold text-white">Pay with PayPal ↗</a>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <p className="text-gray-400 text-sm">💎 Diamonds (Earnings)</p>
          <p className="text-3xl font-bold text-cyan-400 mt-1">27,138</p>
          <button className="mt-3 px-4 py-2 bg-cyan-600 hover:bg-cyan-700 rounded-lg text-sm font-bold">Withdraw</button>
        </div>
      </div>

      <h3 className="font-bold mb-3">Recent Transactions</h3>
      <div className="space-y-2">
        {[
          { desc: 'Gift from @viewer123', amount: '+150 💎', time: '2 min ago' },
          { desc: 'PK Battle Win', amount: '+500 💎', time: '1 hour ago' },
          { desc: 'Sent Rose to @creator', amount: '-1 🪙', time: '3 hours ago' },
          { desc: 'Coin Purchase', amount: '+500 🪙', time: '1 day ago' },
        ].map((tx, i) => (
          <div key={i} className="flex items-center justify-between bg-gray-900/50 border border-gray-800 rounded-lg p-3">
            <div>
              <p className="text-sm">{tx.desc}</p>
              <p className="text-xs text-gray-500">{tx.time}</p>
            </div>
            <span className={`text-sm font-bold ${tx.amount.startsWith('+') ? 'text-emerald-400' : 'text-red-400'}`}>
              {tx.amount}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
