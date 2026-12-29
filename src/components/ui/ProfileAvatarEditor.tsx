import { useEffect, useRef, useState } from 'react';
import { Camera, Eye, Pencil, Trash2, Upload, X } from 'lucide-react';
import { UserAvatar } from './UserAvatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './dialog';
import { Button } from './button';

interface Props {
  name: string;
  profilePicUrl: string | null;
  onUpload: (file: File) => Promise<void>;
  onRemove: () => Promise<void>;
  size?: 'md' | 'lg';
  className?: string;
}

export function ProfileAvatarEditor({ name, profilePicUrl, onUpload, onRemove, size = 'lg', className = '' }: Props) {
  const [open, setOpen] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const [loading, setLoading] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOpen(false);
    setLoading(true);
    try {
      await onUpload(file);
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveConfirmed = async () => {
    setShowConfirmDelete(false);
    setOpen(false);
    setLoading(true);
    try {
      await onRemove();
    } finally {
      setLoading(false);
    }
  };

  const avatarSize = size === 'lg' ? 'w-14 h-14' : 'w-10 h-10';
  const btnSize = size === 'lg' ? 'w-7 h-7' : 'w-6 h-6';

  return (
    <>
      <div ref={containerRef} className={`relative inline-block ${className}`}>
        {/* Avatar (no hover overlay — pencil button handles editing) */}
        <div
          className={`${avatarSize} rounded-full cursor-pointer ${loading ? 'opacity-60' : ''}`}
          onClick={() => !loading && setOpen(o => !o)}
        >
          <UserAvatar name={name} profilePicUrl={profilePicUrl} size={size} />
        </div>

        {/* Edit button — bottom-right corner */}
        <button
          type="button"
          disabled={loading}
          onClick={() => setOpen(o => !o)}
          className={`absolute -bottom-0.5 -right-0.5 ${btnSize} rounded-full bg-white border border-slate-200 shadow flex items-center justify-center hover:bg-slate-50 transition-colors disabled:opacity-50`}
          title="Edit photo"
        >
          {loading ? (
            <span className="w-3 h-3 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />
          ) : (
            <Pencil className="w-3 h-3 text-slate-600" />
          )}
        </button>

        {/* Popup menu */}
        {open && !loading && (
          <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-50 bg-white rounded-xl shadow-lg border border-slate-100 py-1 min-w-[168px]">
            {profilePicUrl && (
              <button
                type="button"
                onClick={() => { setOpen(false); setShowPreview(true); }}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <Eye className="w-4 h-4 text-slate-500 flex-shrink-0" />
                View photo
              </button>
            )}
            <button
              type="button"
              onClick={() => { setOpen(false); fileInputRef.current?.click(); }}
              className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
            >
              {profilePicUrl ? (
                <Camera className="w-4 h-4 text-slate-500 flex-shrink-0" />
              ) : (
                <Upload className="w-4 h-4 text-slate-500 flex-shrink-0" />
              )}
              {profilePicUrl ? 'Change photo' : 'Upload photo'}
            </button>
            {profilePicUrl && (
              <button
                type="button"
                onClick={() => { setOpen(false); setShowConfirmDelete(true); }}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 transition-colors"
              >
                <Trash2 className="w-4 h-4 flex-shrink-0" />
                Remove photo
              </button>
            )}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      {/* Photo preview modal */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-sm p-0 overflow-hidden rounded-2xl">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowPreview(false)}
              className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/50 flex items-center justify-center hover:bg-black/70 transition-colors"
            >
              <X className="w-4 h-4 text-white" />
            </button>
            {profilePicUrl && (
              <img
                src={profilePicUrl}
                alt={name}
                className="w-full h-auto object-cover"
              />
            )}
          </div>
          <div className="px-4 py-3 bg-white">
            <p className="text-sm font-semibold text-slate-800 text-center">{name}</p>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation modal */}
      <Dialog open={showConfirmDelete} onOpenChange={setShowConfirmDelete}>
        <DialogContent className="max-w-xs rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-center text-base">Remove profile photo?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-500 text-center -mt-1">This cannot be undone.</p>
          <div className="flex gap-3 mt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setShowConfirmDelete(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              onClick={handleRemoveConfirmed}
            >
              Remove
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
