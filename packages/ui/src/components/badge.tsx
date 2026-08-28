import React from 'react';
import { cn } from '../utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'live' | 'pk' | 'vip';
}

export const Badge: React.FC<BadgeProps> = ({ className, variant = 'default', children, ...props }) => (
  <span
    className={cn(
      'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold',
      variant === 'default' && 'bg-gray-700 text-gray-200',
      variant === 'live' && 'bg-red-600 text-white animate-pulse',
      variant === 'pk' && 'bg-gradient-to-r from-orange-500 to-red-500 text-white',
      variant === 'vip' && 'bg-gradient-to-r from-yellow-500 to-amber-500 text-black',
      className
    )}
    {...props}
  >
    {children}
  </span>
);
