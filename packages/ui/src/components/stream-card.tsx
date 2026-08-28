import React from 'react';
import { cn } from '../utils';
import { Badge } from './badge';
import { Avatar } from './avatar';

export interface StreamCardProps {
  title: string;
  hostName: string;
  hostAvatar?: string;
  viewerCount: number;
  thumbnailUrl?: string;
  isLive: boolean;
  mode: string;
  className?: string;
}

export const StreamCard: React.FC<StreamCardProps> = ({
  title, hostName, hostAvatar, viewerCount, thumbnailUrl, isLive, mode, className
}) => (
  <div className={cn('rounded-2xl overflow-hidden bg-gray-900 border border-gray-800 group cursor-pointer hover:border-purple-500/50 transition-all', className)}>
    <div className="relative aspect-[9/16] max-h-[280px]">
      {thumbnailUrl ? (
        <img src={thumbnailUrl} alt={title} className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-purple-900 to-pink-900" />
      )}
      <div className="absolute top-2 left-2 flex gap-1">
        {isLive && <Badge variant="live">LIVE</Badge>}
        {mode === 'pk_battle' && <Badge variant="pk">PK</Badge>}
      </div>
      <div className="absolute top-2 right-2 bg-black/60 rounded-full px-2 py-0.5 text-xs text-white">
        👁 {viewerCount.toLocaleString()}
      </div>
    </div>
    <div className="p-3 flex items-center gap-2">
      <Avatar src={hostAvatar} alt={hostName} size="sm" isLive={isLive} />
      <div className="min-w-0">
        <p className="text-white text-sm font-medium truncate">{title}</p>
        <p className="text-gray-400 text-xs">{hostName}</p>
      </div>
    </div>
  </div>
);
