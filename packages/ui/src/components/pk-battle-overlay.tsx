import React from 'react';
import { cn } from '../utils';

export interface PKBattleOverlayProps {
  challengerName: string;
  defenderName: string;
  challengerScore: number;
  defenderScore: number;
  timeRemaining: number;
  className?: string;
}

export const PKBattleOverlay: React.FC<PKBattleOverlayProps> = ({
  challengerName, defenderName, challengerScore, defenderScore, timeRemaining, className
}) => {
  const total = challengerScore + defenderScore || 1;
  const challengerPercent = (challengerScore / total) * 100;

  return (
    <div className={cn('absolute top-0 left-0 right-0 p-4', className)}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-blue-400 font-bold text-sm">{challengerName}</span>
        <span className="text-white/80 text-xs font-mono">{Math.floor(timeRemaining / 60)}:{(timeRemaining % 60).toString().padStart(2, '0')}</span>
        <span className="text-red-400 font-bold text-sm">{defenderName}</span>
      </div>
      <div className="h-2 rounded-full overflow-hidden bg-red-500">
        <div
          className="h-full bg-blue-500 transition-all duration-500"
          style={{ width: `${challengerPercent}%` }}
        />
      </div>
      <div className="flex justify-between mt-1">
        <span className="text-blue-300 text-xs font-bold">{challengerScore.toLocaleString()}</span>
        <span className="text-red-300 text-xs font-bold">{defenderScore.toLocaleString()}</span>
      </div>
    </div>
  );
};
