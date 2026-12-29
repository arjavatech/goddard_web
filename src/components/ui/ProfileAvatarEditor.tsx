import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Image as ImageIcon, Trash2 } from 'lucide-react';
import { UserAvatar } from './UserAvatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './dialog';
import { Button } from './button';

interface Props {
  name: string;
  profilePicUrl: string | null;
  onUpload: (file: File) => Promise<void>;
  onRemove: () => Promise<void>;
  size?: 'md' | 'lg' | 'xl';
  className?: string;
  badge?: React.ReactNode;
}

const avatarSizeMap = { md: 'w-10 h-10', lg: 'w-14 h-14', xl: 'w-20 h-20' } as const;

export function ProfileAvatarEditor({
  name,
  profilePicUrl,
  onUpload,
  onRemove,
  size = 'lg',
  className = '',
  badge,
}: Props) {
  const [open, setOpen] = useState(false);
  const [popupPos, setPopupPos] = useState<{ top: number; left: number } | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const [loading, setLoading] = useState(false);
  const [cacheBust, setCacheBust] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleEditClick = () => {
    if (loading) return;
    setOpen((o) => !o);
  };

  // Recalculate popup position whenever it's open or the button's position changes
  const calculatePopupPos = () => {
    if (!triggerRef.current) return null;
    
    const btnRect = triggerRef.current.getBoundingClientRect();
    
    // For position:fixed, calculate relative to viewport directly
    // The popup will render in a portal at document.body, so it's not affected
    // by any transformed ancestors
    return {
      top: btnRect.bottom + 6,
      left: btnRect.left + btnRect.width / 2,
    };
  };

  // Update popup position whenever it's open or window resizes
  useEffect(() => {
    if (!open) return;
    
    const updatePosition = () => {
      setPopupPos(calculatePopupPos());
    };
    
    // Initial calculation
    updatePosition();
    
    // Recalculate on scroll, resize, or animation frame
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    
    // Also recalculate on animation frame to catch layout changes
    let animationFrameId: number;
    const scheduleRecalc = () => {
      animationFrameId = requestAnimationFrame(updatePosition);
    };
    const intervalId = setInterval(scheduleRecalc, 100); // Recalc every 100ms while open
    
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
      clearInterval(intervalId);
      cancelAnimationFrame(animationFrameId);
    };
  }, [open]);

  // Close when clicking outside the component
  useEffect(() => {
    if (!open) return;
    const handleDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleDown);
    return () => document.removeEventListener('mousedown', handleDown);
  }, [open]);

  // Close popup on any scroll or resize so the fixed position never drifts from the button
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      await onUpload(file);
      setCacheBust((k) => k + 1);
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveConfirmed = async () => {
    setShowConfirmDelete(false);
    setLoading(true);
    try {
      await onRemove();
    } finally {
      setLoading(false);
    }
  };

  // Append cache-bust suffix after upload so the browser fetches the fresh image
  // even when the S3 URL is the same (backend uses a fixed key per user).
  const displayUrl = profilePicUrl && cacheBust > 0
    ? `${profilePicUrl}?_cb=${cacheBust}`
    : profilePicUrl;

  const ringClass =
    size === 'xl' ? 'ring-4 ring-white shadow-lg' : size === 'lg' ? 'shadow-md' : 'shadow-sm';

  return (
    <>
      <div ref={containerRef} className={`flex flex-col items-center gap-1 ${className}`}>
        {/* Avatar */}
        <div className="relative">
          <div
            className={`${avatarSizeMap[size]} rounded-full overflow-hidden ${ringClass} ${loading ? 'opacity-60' : ''}`}
          >
            <UserAvatar name={name} profilePicUrl={displayUrl} size={size} />
          </div>
          {badge}
        </div>

        {/* Trigger */}
        <button
          ref={triggerRef}
          type="button"
          disabled={loading}
          onClick={handleEditClick}
          className="text-sm font-semibold text-emerald-600 hover:text-emerald-700 disabled:opacity-50 transition-colors"
        >
          {loading ? 'Saving…' : 'Edit photo'}
        </button>

        {/* Popup — rendered via Portal at document.body to escape
            transformed ancestors and ensure position:fixed works correctly.
            Coordinates are recalculated continuously to stay accurate. */}
        {open && popupPos && createPortal(
          <div
            style={{ 
              position: 'fixed', 
              top: popupPos.top, 
              left: popupPos.left + 80, 
              transform: 'translateX(-50%)',
              pointerEvents: 'auto'
            }}
            className="z-[9999] w-64 rounded-2xl overflow-hidden border border-slate-100 shadow-xl bg-white"
          >
            {/* Header */}
            <div className="flex items-center gap-3 px-4 py-3 bg-slate-50 border-b border-slate-100">
              <div className="w-10 h-10 rounded-full overflow-hidden flex-shrink-0 shadow-sm">
                <UserAvatar name={name} profilePicUrl={displayUrl} size="md" />
              </div>
              <span className="text-sm font-semibold text-slate-800 leading-tight">
                Edit profile picture
              </span>
            </div>

            {/* Choose photo */}
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={() => { setOpen(false); fileInputRef.current?.click(); }}
              className="w-full flex items-center gap-3 px-5 py-3.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <ImageIcon className="w-5 h-5 text-slate-500 flex-shrink-0" />
              Choose photo
            </button>

            {/* View photo */}
            {profilePicUrl && (
              <>
                <div className="border-t border-slate-100" />
                <button
                  type="button"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={() => { setOpen(false); setShowPreview(true); }}
                  className="w-full flex items-center gap-3 px-5 py-3.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <svg className="w-5 h-5 text-slate-500 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M2 12s3.636-7 10-7 10 7 10 7-3.636 7-10 7-10-7-10-7z" />
                  </svg>
                  View photo
                </button>
              </>
            )}

            {/* Delete photo */}
            {profilePicUrl && (
              <>
                <div className="border-t border-slate-100" />
                <button
                  type="button"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={() => { setOpen(false); setShowConfirmDelete(true); }}
                  className="w-full flex items-center gap-3 px-5 py-3.5 text-sm text-red-500 hover:bg-red-50 transition-colors"
                >
                  <Trash2 className="w-5 h-5 flex-shrink-0" />
                  Delete photo
                </button>
              </>
            )}
          </div>,
          document.body
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Photo preview */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-sm p-0 overflow-hidden rounded-2xl">
          {displayUrl && (
            <img src={displayUrl} alt={name} className="w-full h-auto object-cover" />
          )}
          <div className="px-4 py-3 bg-white">
            <p className="text-sm font-semibold text-slate-800 text-center">{name}</p>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <Dialog open={showConfirmDelete} onOpenChange={setShowConfirmDelete}>
        <DialogContent className="max-w-xs rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-center text-base">Delete profile photo?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-500 text-center -mt-1">This cannot be undone.</p>
          <div className="flex gap-3 mt-2">
            <Button variant="outline" className="flex-1" onClick={() => setShowConfirmDelete(false)}>
              Cancel
            </Button>
            <Button variant="destructive" className="flex-1" onClick={handleRemoveConfirmed}>
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
