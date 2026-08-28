import React from 'react';
import { cn } from '../utils';

export interface GiftAnimationProps {
  giftName: string;
  senderName: string;
  quantity: number;
  comboCount: number;
  iconUrl: string;
  className?: string;
}

export const GiftAnimation: React.FC<GiftAnimationProps> = ({
  giftName, senderName, quantity, comboCount, iconUrl, className
}) => (
  <div className={cn(
    'flex items-center gap-3 bg-black/60 backdrop-blur-md rounded-full px-4 py-2 animate-slide-in',
    className
  )}>
    <img src={iconUrl} alt={giftName} className="w-10 h-10" />
    <div>
      <p className="text-white text-sm font-semibold">{senderName}</p>
      <p className="text-gray-300 text-xs">sent {giftName} x{quantity}</p>
    </div>
    {comboCount > 1 && (
      <span className="ml-auto text-yellow-400 font-black text-lg animate-bounce">
        x{comboCount}
      </span>
    )}
  </div>
);
