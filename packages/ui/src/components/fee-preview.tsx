import React from 'react';
import { cn } from '../utils';

export interface FeePreviewProps {
  amount: number;
  creatorGets: number;
  agencyGets: number;
  platformFee: number;
  className?: string;
}

export const FeePreview: React.FC<FeePreviewProps> = ({
  amount, creatorGets, agencyGets, platformFee, className
}) => (
  <div className={cn('bg-gray-800/50 rounded-xl p-4 border border-gray-700', className)}>
    <h4 className="text-gray-400 text-xs uppercase tracking-wider mb-3">Revenue Split Preview</h4>
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <span className="text-sm text-gray-300">Total Gift Value</span>
        <span className="text-white font-bold">💎 {amount.toLocaleString()}</span>
      </div>
      <div className="h-3 rounded-full overflow-hidden flex">
        <div className="bg-emerald-500" style={{ width: `${(creatorGets/amount)*100}%` }} />
        <div className="bg-blue-500" style={{ width: `${(agencyGets/amount)*100}%` }} />
        <div className="bg-purple-500" style={{ width: `${(platformFee/amount)*100}%` }} />
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div>
          <p className="text-emerald-400 font-bold text-sm">💎 {creatorGets}</p>
          <p className="text-gray-500 text-xs">Creator (60%)</p>
        </div>
        <div>
          <p className="text-blue-400 font-bold text-sm">💎 {agencyGets}</p>
          <p className="text-gray-500 text-xs">Agency (10%)</p>
        </div>
        <div>
          <p className="text-purple-400 font-bold text-sm">💎 {platformFee}</p>
          <p className="text-gray-500 text-xs">Platform (30%)</p>
        </div>
      </div>
    </div>
  </div>
);
