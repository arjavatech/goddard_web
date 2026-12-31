import { useState, useEffect, useCallback } from 'react';
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext, useSortable, rectSortingStrategy, arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Plus, Trash2, Copy, Check, MoreVertical, FolderPlus, Link2, GripVertical,
} from 'lucide-react';
import { useUserContext } from '../../contexts/UserContext';
import { Button } from '../../components/ui/button';
import { AsyncButton } from '../../components/ui/async-button';
import { Input } from '../../components/ui/input';
import {
  Dialog, DialogContent, DialogTitle,
} from '../../components/ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';
import { cn } from '../../lib/utils';
import {
  fetchCategories, fetchLinks,
  createCategory, deleteCategory,
  createLink, deleteLink, reorderLinks,
  type ExternalLinkCategory, type ExternalLink,
} from '../../services/api/externalLinks';

// ── Favicon / letter avatar ────────────────────────────────────────────────────

function LinkFavicon({ link }: { link: ExternalLink }) {
  const [failed, setFailed] = useState(false);
  const letter = link.title.charAt(0).toUpperCase();
  const hue = [...link.title].reduce((acc, c) => acc + c.charCodeAt(0), 0) % 360;
  let domain = '';
  try { domain = new URL(link.url).hostname; } catch { /* ignore */ }

  if (failed || !domain) {
    return (
      <div
        style={{ background: `hsl(${hue},55%,46%)` }}
        className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-base font-bold select-none flex-shrink-0"
      >
        {letter}
      </div>
    );
  }
  return (
    <img
      src={`https://www.google.com/s2/favicons?domain=${domain}&sz=128`}
      onError={() => setFailed(true)}
      alt=""
      className="w-9 h-9 rounded-xl object-contain flex-shrink-0"
    />
  );
}

// ── Drive-style grid card ─────────────────────────────────────────────────────

function LinkCard({
  link, isAdmin, onDelete, dragListeners, dragAttributes,
}: {
  link: ExternalLink;
  isAdmin: boolean;
  onDelete: (link: ExternalLink) => void;
  dragListeners?: Record<string, unknown>;
  dragAttributes?: Record<string, unknown>;
}) {
  const [copied, setCopied] = useState(false);
  const hue = [...link.title].reduce((acc, c) => acc + c.charCodeAt(0), 0) % 360;

  function handleCopy(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard.writeText(link.url).then(() => {
      setCopied(true); setTimeout(() => setCopied(false), 1800);
    });
  }

  return (
    <div
      className={cn(
        'group rounded-xl border bg-white overflow-hidden cursor-pointer transition-all select-none',
        'border-slate-200 hover:border-[#0F2D52]/30 hover:shadow-md',
      )}
      onClick={() => window.open(link.url, '_blank', 'noopener,noreferrer')}
    >
      {/* Icon area */}
      <div
        className="relative flex items-center justify-center h-[68px]"
        style={{ background: `hsl(${hue},55%,96%)` }}
      >
        {/* Drag handle — only admin, top-left */}
        {isAdmin && dragListeners && (
          <div
            {...dragAttributes}
            {...dragListeners}
            onClick={e => e.stopPropagation()}
            className="absolute top-1 left-1 opacity-0 group-hover:opacity-40 hover:!opacity-80 cursor-grab touch-none z-10 p-0.5"
          >
            <GripVertical className="w-3 h-3 text-slate-500" />
          </div>
        )}

        <LinkFavicon link={link} />

        {/* Three-dot menu — always slightly visible, top-right */}
        <div
          className="absolute top-1.5 right-1.5 z-10"
          onClick={e => e.stopPropagation()}
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="p-1 rounded-lg bg-white/70 backdrop-blur-sm hover:bg-white shadow-sm text-slate-400 hover:text-slate-700 opacity-0 group-hover:opacity-100 transition-all"
              >
                <MoreVertical className="w-3.5 h-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-0 w-[90px] p-0.5" onClick={e => e.stopPropagation()}>
              <DropdownMenuItem onSelect={handleCopy as any} className="text-xs px-2 py-1 gap-1.5">
                {copied ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied!' : 'Copy'}
              </DropdownMenuItem>
              {isAdmin && (
                <>
                  <DropdownMenuSeparator className="my-0.5" />
                  <DropdownMenuItem
                    onSelect={() => onDelete(link)}
                    className="text-xs px-2 py-1 gap-1.5 text-red-600 focus:text-red-600"
                  >
                    <Trash2 className="w-3 h-3" />
                    Delete
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Title row */}
      <div className="px-2 py-1.5 border-t border-slate-100">
        <p className="text-[11px] font-semibold text-slate-700 truncate leading-tight">{link.title}</p>
      </div>
    </div>
  );
}

// ── Sortable wrapper — drag handle separate from card click ───────────────────

function SortableLinkCard({ link, isAdmin, onDelete }: {
  link: ExternalLink; isAdmin: boolean; onDelete: (link: ExternalLink) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: link.id });

  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.45 : 1 };

  return (
    <div ref={setNodeRef} style={style}>
      <LinkCard
        link={link}
        isAdmin={isAdmin}
        onDelete={onDelete}
        dragListeners={isAdmin ? (listeners as Record<string, unknown>) : undefined}
        dragAttributes={isAdmin ? (attributes as unknown as Record<string, unknown>) : undefined}
      />
    </div>
  );
}

// ── Add Category Dialog ────────────────────────────────────────────────────────

function CategoryDialog({
  open, onOpenChange, schoolId, onDone,
}: {
  open: boolean; onOpenChange: (v: boolean) => void;
  schoolId: string; onDone: (cat: ExternalLinkCategory) => void;
}) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { if (open) { setName(''); setError(''); } }, [open]);

  async function handleSave() {
    if (!name.trim()) { setError('Category name is required'); throw new Error('validation'); }
    const cat = await createCategory({ school_id: schoolId, name: name.trim() });
    onDone(cat);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-sm sm:max-w-md rounded-2xl border border-slate-100 bg-white overflow-hidden shadow-2xl p-0 gap-0">
        <div className="flex-shrink-0 px-6 py-4 border-b bg-slate-50/50">
          <DialogTitle className="text-lg font-bold text-slate-900">New Category</DialogTitle>
        </div>
        <div className="p-6">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            Category Name
          </label>
          <Input
            autoFocus
            value={name}
            onChange={e => { setName(e.target.value); setError(''); }}
            onKeyDown={e => e.key === 'Enter' && handleSave().catch(() => {})}
            placeholder="e.g. Learning Resources"
            className={cn('w-full h-10 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white', error && 'border-red-400')}
          />
          {error && <p className="text-xs text-red-600 mt-1 font-semibold">{error}</p>}
        </div>
        <div className="flex-shrink-0 px-6 py-4 border-t bg-slate-50/20 flex gap-3 justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}
            className="h-10 border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-600 px-4">
            Cancel
          </Button>
          <AsyncButton
            onClick={handleSave}
            disabled={!name.trim()}
            className="h-10 rounded-xl text-xs font-bold px-5 bg-[#0F2D52] hover:bg-[#163e6b] text-white transition-all"
          >
            Add Category
          </AsyncButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Add Link Dialog ────────────────────────────────────────────────────────────

function AddLinkDialog({
  open, onOpenChange, categories, defaultCategoryId, schoolId, onDone,
}: {
  open: boolean; onOpenChange: (v: boolean) => void;
  categories: ExternalLinkCategory[]; defaultCategoryId: string | null;
  schoolId: string; onDone: (link: ExternalLink) => void;
}) {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      setTitle(''); setUrl(''); setErrors({});
      setCategoryId(defaultCategoryId ?? categories[0]?.id ?? '');
    }
  }, [open, defaultCategoryId, categories]);

  function validate() {
    const e: Record<string, string> = {};
    if (!title.trim()) e.title = 'Title is required';
    if (!url.trim()) e.url = 'URL is required';
    else if (!url.startsWith('http://') && !url.startsWith('https://'))
      e.url = 'Must start with http:// or https://';
    if (!categoryId) e.categoryId = 'Select a category';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSave() {
    if (!validate()) throw new Error('validation');
    const link = await createLink({
      school_id: schoolId, category_id: categoryId,
      title: title.trim(), url: url.trim(),
    });
    onDone(link);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-sm sm:max-w-md rounded-2xl border border-slate-100 bg-white overflow-hidden shadow-2xl p-0 gap-0">
        <div className="flex-shrink-0 px-6 py-4 border-b bg-slate-50/50">
          <DialogTitle className="text-lg font-bold text-slate-900">Add External Link</DialogTitle>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Title</label>
            <Input autoFocus value={title}
              onChange={e => { setTitle(e.target.value); setErrors(p => ({ ...p, title: '' })); }}
              placeholder="e.g. Google Drive"
              className={cn('w-full h-10 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white', errors.title && 'border-red-400')} />
            {errors.title && <p className="text-xs text-red-600 mt-1 font-semibold">{errors.title}</p>}
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">URL</label>
            <Input value={url}
              onChange={e => { setUrl(e.target.value); setErrors(p => ({ ...p, url: '' })); }}
              placeholder="https://"
              className={cn('w-full h-10 rounded-xl border-slate-200 text-sm focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white', errors.url && 'border-red-400')} />
            {errors.url && <p className="text-xs text-red-600 mt-1 font-semibold">{errors.url}</p>}
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Category</label>
            <select value={categoryId}
              onChange={e => { setCategoryId(e.target.value); setErrors(p => ({ ...p, categoryId: '' })); }}
              className={cn(
                'w-full h-10 px-3 rounded-xl border border-slate-200 text-sm bg-white text-slate-700',
                'focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all',
                errors.categoryId && 'border-red-400',
              )}>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {errors.categoryId && <p className="text-xs text-red-600 mt-1 font-semibold">{errors.categoryId}</p>}
          </div>
        </div>
        <div className="flex-shrink-0 px-6 py-4 border-t bg-slate-50/20 flex gap-3 justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}
            className="h-10 border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-600 px-4">
            Cancel
          </Button>
          <AsyncButton onClick={handleSave}
            className="h-10 rounded-xl text-xs font-bold px-5 bg-[#0F2D52] hover:bg-[#163e6b] text-white transition-all">
            Add Link
          </AsyncButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Delete confirmation dialog ─────────────────────────────────────────────────

function DeleteDialog({
  open, onOpenChange, label, onConfirm,
}: {
  open: boolean; onOpenChange: (v: boolean) => void; label: string; onConfirm: () => Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-sm sm:max-w-md rounded-2xl border border-slate-100 bg-white overflow-hidden shadow-2xl p-0 gap-0">
        <div className="flex-shrink-0 px-6 py-4 border-b bg-slate-50/50">
          <DialogTitle className="text-lg font-bold text-slate-900">Delete "{label}"</DialogTitle>
        </div>
        <div className="p-6">
          <p className="text-sm text-slate-600">This action cannot be undone.</p>
        </div>
        <div className="flex-shrink-0 px-6 py-4 border-t bg-slate-50/20 flex gap-3 justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}
            className="h-10 border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-600 px-4">
            Cancel
          </Button>
          <AsyncButton onClick={onConfirm}
            className="h-10 rounded-xl text-xs font-bold px-5 bg-red-600 hover:bg-red-700 text-white transition-all">
            Delete
          </AsyncButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────

export function ExternalLinks() {
  const { userData } = useUserContext();
  const schoolId = userData?.schoolId ?? null;
  const isAdmin =
    userData?.role?.toLowerCase() === 'admin' ||
    userData?.role?.toLowerCase() === 'superadmin' ||
    userData?.role?.toLowerCase() === 'owner';

  const [categories, setCategories] = useState<ExternalLinkCategory[]>([]);
  const [links, setLinks] = useState<ExternalLink[]>([]);
  const [loading, setLoading] = useState(true);

  const [catDialogOpen, setCatDialogOpen] = useState(false);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkDialogCatId, setLinkDialogCatId] = useState<string | null>(null);
  const [deleteCat, setDeleteCat] = useState<ExternalLinkCategory | null>(null);
  const [deleteLink_, setDeleteLink_] = useState<ExternalLink | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const load = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    try {
      const [cats, lnks] = await Promise.all([fetchCategories(schoolId), fetchLinks(schoolId)]);
      setCategories(cats); setLinks(lnks);
    } finally { setLoading(false); }
  }, [schoolId]);

  useEffect(() => { load(); }, [load]);

  const linksFor = (catId: string) =>
    [...links.filter(l => l.category_id === catId)].sort((a, b) => a.display_order - b.display_order);

  function handleLinkDragEnd(catId: string, event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const catLinks = linksFor(catId);
    const oldIdx = catLinks.findIndex(l => l.id === active.id);
    const newIdx = catLinks.findIndex(l => l.id === over.id);
    const reordered = arrayMove(catLinks, oldIdx, newIdx).map((l, i) => ({ ...l, display_order: i }));
    setLinks(prev => [...prev.filter(l => l.category_id !== catId), ...reordered]);
    reorderLinks(schoolId!, reordered.map((l, i) => ({ id: l.id, display_order: i }))).catch(() => load());
  }

  async function confirmDeleteCategory() {
    if (!deleteCat) return;
    await deleteCategory(deleteCat.id);
    setCategories(prev => prev.filter(c => c.id !== deleteCat.id));
    setLinks(prev => prev.filter(l => l.category_id !== deleteCat.id));
    setDeleteCat(null);
  }

  async function confirmDeleteLink() {
    if (!deleteLink_) return;
    await deleteLink(deleteLink_.id);
    setLinks(prev => prev.filter(l => l.id !== deleteLink_.id));
    setDeleteLink_(null);
  }

  if (!schoolId || loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="w-6 h-6 border-2 border-[#0F2D52] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">

      {/* ── Page header ── */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">External Links</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Quick access to your school's web tools and resources
          </p>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setCatDialogOpen(true)}
              className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold rounded-xl border-slate-200">
              <FolderPlus className="w-4 h-4" />
              New Category
            </Button>
            <button
              onClick={() => { setLinkDialogCatId(categories[0]?.id ?? null); setLinkDialogOpen(true); }}
              disabled={categories.length === 0}
              className="inline-flex items-center gap-2 h-10 px-4 bg-[#0F2D52] text-white text-sm font-semibold rounded-xl hover:bg-[#163e6b] transition-colors shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Plus className="w-4 h-4" />
              Add Link
            </button>
          </div>
        )}
      </div>

      {/* ── Empty state ── */}
      {categories.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-16 flex flex-col items-center gap-3 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#EFF5FB] flex items-center justify-center">
            <Link2 className="w-6 h-6 text-[#0F2D52]/50" />
          </div>
          <p className="text-sm font-semibold text-slate-600">No categories yet</p>
          <p className="text-xs text-slate-400">
            {isAdmin ? 'Create a category to start adding links.' : 'No external links available.'}
          </p>
          {isAdmin && (
            <button onClick={() => setCatDialogOpen(true)}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F2D52] text-white text-sm font-semibold rounded-xl hover:bg-[#163e6b] transition-colors">
              <FolderPlus className="w-4 h-4" />
              New Category
            </button>
          )}
        </div>
      )}

      {/* ── Category sections ── */}
      <div className="space-y-8">
        {categories.map(cat => {
          const catLinks = linksFor(cat.id);
          return (
            <div key={cat.id}>
              {/* Category header */}
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold text-slate-900">{cat.name}</h2>
                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => { setLinkDialogCatId(cat.id); setLinkDialogOpen(true); }}
                      className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-bold text-[#0F2D52] border border-[#0F2D52]/30 hover:bg-[#0F2D52] hover:text-white hover:border-[#0F2D52] rounded-xl transition-all"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Link
                    </button>
                    <button
                      onClick={() => setDeleteCat(cat)}
                      className="h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 border border-slate-200 hover:border-red-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                      title="Delete category"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                )}
              </div>

              {/* Drive-style grid */}
              {catLinks.length === 0 ? (
                <div
                  className={cn(
                    'flex items-center justify-center py-10 rounded-xl border-2 border-dashed border-slate-200 text-slate-400',
                    isAdmin && 'cursor-pointer hover:border-[#0F2D52]/30 hover:text-[#0F2D52] hover:bg-[#EFF5FB]/30 transition-all',
                  )}
                  onClick={isAdmin ? () => { setLinkDialogCatId(cat.id); setLinkDialogOpen(true); } : undefined}
                >
                  <span className="flex items-center gap-1.5 text-xs font-medium">
                    {isAdmin ? <><Plus className="w-3.5 h-3.5" /> Add first link</> : 'No links yet'}
                  </span>
                </div>
              ) : isAdmin ? (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={e => handleLinkDragEnd(cat.id, e)}
                >
                  <SortableContext items={catLinks.map(l => l.id)} strategy={rectSortingStrategy}>
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-3">
                      {catLinks.map(link => (
                        <SortableLinkCard
                          key={link.id}
                          link={link}
                          isAdmin={isAdmin}
                          onDelete={setDeleteLink_}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              ) : (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-3">
                  {catLinks.map(link => (
                    <LinkCard
                      key={link.id}
                      link={link}
                      isAdmin={false}
                      onDelete={() => {}}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ── Dialogs ── */}
      <CategoryDialog
        open={catDialogOpen}
        onOpenChange={setCatDialogOpen}
        schoolId={schoolId}
        onDone={cat => setCategories(prev => [...prev, cat])}
      />

      <AddLinkDialog
        open={linkDialogOpen}
        onOpenChange={setLinkDialogOpen}
        categories={categories}
        defaultCategoryId={linkDialogCatId}
        schoolId={schoolId}
        onDone={link => setLinks(prev => [...prev, link])}
      />

      {deleteCat && (
        <DeleteDialog
          open={!!deleteCat}
          onOpenChange={v => { if (!v) setDeleteCat(null); }}
          label={deleteCat.name}
          onConfirm={confirmDeleteCategory}
        />
      )}

      {deleteLink_ && (
        <DeleteDialog
          open={!!deleteLink_}
          onOpenChange={v => { if (!v) setDeleteLink_(null); }}
          label={deleteLink_.title}
          onConfirm={confirmDeleteLink}
        />
      )}
    </div>
  );
}
