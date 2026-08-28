import React from 'react';
import { cn } from '../utils';

export interface AvatarProps {
  src?: string | null;
  alt?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  isLive?: boolean;
}

const sizeMap = { sm: 'w-8 h-8', md: 'w-10 h-10', lg: 'w-14 h-14', xl: 'w-20 h-20' };

export const Avatar: React.FC<AvatarProps> = ({ src, alt, size = 'md', className, isLive }) => (
  <div className={cn('relative', className)}>
    <div className={cn(
      'rounded-full overflow-hidden bg-gray-700',
      sizeMap[size],
      isLive && 'ring-2 ring-red-500 ring-offset-2 ring-offset-gray-900'
    )}>
      {src ? (
        <img src={src} alt={alt} className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-gray-400 font-bold">
          {alt?.charAt(0)?.toUpperCase() || '?'}
        </div>
      )}
    </div>
    {isLive && (
      <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 bg-red-600 text-white text-[10px] font-bold px-1.5 rounded-full">
        LIVE
      </span>
    )}
  </div>
);
