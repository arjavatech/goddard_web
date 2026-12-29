import { Camera } from 'lucide-react';
import { avatarColor, initials } from '../tasks/TaskCard';

type Size = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const sizeClasses: Record<Size, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-xl',
  xl: 'w-20 h-20 text-2xl',
};

interface Props {
  name: string;
  profilePicUrl?: string | null;
  size?: Size;
  className?: string;
  onUploadClick?: () => void;
}

export function UserAvatar({ name, profilePicUrl, size = 'sm', className = '', onUploadClick }: Props) {
  const base = `rounded-full flex-shrink-0 ${sizeClasses[size]} ${className}`;

  const inner = profilePicUrl ? (
    <img
      src={profilePicUrl}
      alt={name}
      className={`${base} object-cover`}
    />
  ) : (
    <div className={`${base} flex items-center justify-center text-white font-bold ${avatarColor(name || ' ')}`}>
      {initials(name || ' ')}
    </div>
  );

  if (!onUploadClick) return inner;

  return (
    <div className="relative inline-block group cursor-pointer" onClick={onUploadClick}>
      {inner}
      <div className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
        <Camera className="text-white" size={size === 'lg' ? 20 : 14} />
      </div>
    </div>
  );
}
