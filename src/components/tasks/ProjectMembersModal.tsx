import { useEffect, useState } from 'react';
import { Check, ChevronsUpDown, Plus, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import {
  listMembers, addMember, removeMember, updateMember,
  type ProjectMember,
} from '../../services/api/tasks';
import { fetchSchoolMembers } from '../../services/api/employee';
import { useToast } from '../../contexts/ToastContext';
import { useAuth } from '../../services/auth/useAuth';
import { cn } from '../../lib/utils';

type SchoolMember = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  memberType: 'employee' | 'admin' | 'vendor';
};

interface Props {
  open: boolean;
  onClose: () => void;
  projectId: string;
  readOnly?: boolean;
}

const ACCESS_LEVELS = ['admin', 'member', 'viewer'];

type MemberTab = 'all' | 'admin' | 'member' | 'viewer';

const isAdminRole = (m: ProjectMember) =>
  m.userRole === 'SuperAdmin' || m.userRole === 'Admin';

export function ProjectMembersModal({ open, onClose, projectId, readOnly = false }: Props) {
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [allMembers, setAllMembers] = useState<SchoolMember[]>([]);
  const [mode, setMode] = useState<'list' | 'add'>('list');
  const [memberTab, setMemberTab] = useState<MemberTab>('all');

  // Add form state
  const [selectedMember, setSelectedMember] = useState<SchoolMember | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [newAccessLevel, setNewAccessLevel] = useState('member');
  const [adding, setAdding] = useState(false);

  const { showToast } = useToast();
  const { user } = useAuth();
  const currentUserId = user?.id;
  const schoolId = localStorage.getItem('schoolId') ?? '';

  const load = async () => {
    setLoading(true);
    try {
      setMembers(await listMembers(projectId));
    } catch {
      showToast('error', 'Failed to load members');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      load();
      fetchSchoolMembers(schoolId).then(setAllMembers).catch(() => {});
    }
  }, [open, projectId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (open && mode === 'add') {
      fetchSchoolMembers(schoolId).then(setAllMembers).catch(() => {});
    }
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const addedUserIds = new Set(members.map(m => m.userId));

  const closeAddForm = () => {
    setSelectedMember(null);
    setSearchOpen(false);
    setSearchQuery('');
    setNewAccessLevel('member');
    setMode('list');
  };

  const handleAdd = async () => {
    if (!selectedMember) return;
    setAdding(true);
    try {
      await addMember(projectId, { userId: selectedMember.id, accessLevel: newAccessLevel });
      closeAddForm();
      await load();
    } catch {
      showToast('error', 'Failed to add member');
    } finally {
      setAdding(false);
    }
  };

  const handleRemove = async (userId: string) => {
    try {
      await removeMember(projectId, userId);
      setMembers(prev => prev.filter(m => m.userId !== userId));
    } catch {
      showToast('error', 'Failed to remove member');
    }
  };

  const handleAccessChange = async (userId: string, accessLevel: string) => {
    try {
      const updated = await updateMember(projectId, userId, { accessLevel });
      setMembers(prev => prev.map(m => m.userId === userId ? updated : m));
    } catch {
      showToast('error', 'Failed to update access level');
    }
  };

  const tabCount = (tab: MemberTab) => {
    if (tab === 'all')    return members.length;
    if (tab === 'admin')  return members.filter(m => isAdminRole(m) || m.accessLevel === 'admin').length;
    if (tab === 'member') return members.filter(m => !isAdminRole(m) && m.accessLevel === 'member').length;
    return members.filter(m => !isAdminRole(m) && m.accessLevel === 'viewer').length;
  };

  const tabMembers = members.filter(m => {
    if (memberTab === 'all')    return true;
    if (memberTab === 'admin')  return isAdminRole(m) || m.accessLevel === 'admin';
    if (memberTab === 'member') return !isAdminRole(m) && m.accessLevel === 'member';
    return !isAdminRole(m) && m.accessLevel === 'viewer';
  });

  const q = searchQuery.toLowerCase();
  const filteredEmps    = allMembers.filter(m => m.memberType === 'employee' && `${m.firstName} ${m.lastName}`.toLowerCase().includes(q));
  const filteredVendors = allMembers.filter(m => m.memberType === 'vendor'   && `${m.firstName} ${m.lastName}`.toLowerCase().includes(q));
  const hasResults = filteredEmps.length > 0 || filteredVendors.length > 0;

  const TAB_LABELS: Record<MemberTab, string> = {
    all: 'All', admin: 'Admin', member: 'Member', viewer: 'Viewer',
  };

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) { onClose(); setMode('list'); setMemberTab('all'); } }}>
      <DialogContent
        className="w-[95vw] max-w-lg rounded-2xl shadow-lg border border-slate-100 bg-white p-6 overflow-visible"
        onInteractOutside={() => { if (mode === 'add') { setSearchOpen(false); setSearchQuery(''); } }}
      >
        <DialogHeader className="mb-4">
          <DialogTitle className="text-lg font-bold text-slate-900">
            {mode === 'list'
              ? <>{`Project Members`}{!loading && members.length > 0 && <span className="ml-1.5 text-sm font-normal text-slate-400">({members.length})</span>}</>
              : 'Add Member'}
          </DialogTitle>
        </DialogHeader>

        {mode === 'list' ? (
          <>
            {/* Tab strip */}
            {!loading && (
              <div className="flex gap-1 mb-3 bg-slate-100/70 p-1 rounded-xl">
                {(['all', 'admin', 'member', 'viewer'] as MemberTab[]).map(tab => {
                  const count = tabCount(tab);
                  return (
                    <button
                      key={tab}
                      onClick={() => setMemberTab(tab)}
                      className={cn(
                        'flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-semibold transition-all',
                        memberTab === tab
                          ? 'bg-white text-[#0F2D52] shadow-sm'
                          : 'text-slate-500 hover:text-slate-700'
                      )}
                    >
                      {TAB_LABELS[tab]}
                      {count > 0 && (
                        <span className={cn(
                          'text-[10px] font-bold px-1.5 py-0.5 rounded-full',
                          memberTab === tab ? 'bg-[#EFF5FB] text-[#0F2D52]' : 'bg-slate-200 text-slate-500'
                        )}>
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="h-6 w-6 animate-spin rounded-full border-b-2 border-[#0F2D52]" />
              </div>
            ) : (
              <div className="relative">
                <div className="space-y-1.5 max-h-[400px] overflow-y-auto pr-2 [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-200 [&::-webkit-scrollbar-track]:bg-transparent">
                  {tabMembers.length === 0 && (
                    <p className="text-sm text-slate-400 text-center py-4">
                      {members.length === 0 ? 'No members yet' : 'No members in this category'}
                    </p>
                  )}
                  {tabMembers.map(m => (
                    <div key={m.userId} className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="w-6 h-6 rounded-full bg-[#0F2D52] text-white text-[10px] flex items-center justify-center font-semibold flex-shrink-0">
                        {m.userName ? m.userName.charAt(0).toUpperCase() : '?'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-slate-700 truncate">
                          {m.userName ?? m.userEmail ?? m.userId}
                          {m.userId === currentUserId && <span className="text-[10px] text-slate-400 ml-1">(You)</span>}
                        </p>
                        {m.userEmail && m.userName && <p className="text-[11px] text-slate-400 truncate">{m.userEmail}</p>}
                      </div>
                      {isAdminRole(m) ? (
                        <span className="text-[11px] font-semibold text-[#0F2D52] bg-[#EFF5FB] px-2 py-0.5 rounded-full flex-shrink-0">
                          {m.userRole}
                        </span>
                      ) : (readOnly || m.userId === currentUserId) ? (
                        <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full flex-shrink-0 capitalize">
                          {m.accessLevel}
                        </span>
                      ) : (
                        <>
                          <select
                            value={m.accessLevel}
                            onChange={e => handleAccessChange(m.userId, e.target.value)}
                            className="text-xs border border-slate-200 rounded-lg px-2 py-0.5 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/20 bg-white"
                          >
                            {ACCESS_LEVELS.map(l => <option key={l} value={l}>{l.charAt(0).toUpperCase() + l.slice(1)}</option>)}
                          </select>
                          <button
                            onClick={() => handleRemove(m.userId)}
                            className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all flex-shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
                <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-white to-transparent rounded-b-xl" />
              </div>
            )}

            {!readOnly && (
              <div className="border-t border-slate-100 pt-4 mt-2 flex justify-end">
                <Button
                  onClick={() => setMode('add')}
                  className="flex items-center gap-2 bg-[#0F2D52] hover:bg-[#0F2D52]/90 text-white"
                >
                  <Plus className="w-4 h-4" />
                  Add Member
                </Button>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="py-2 space-y-4 overflow-visible">
              {/* User picker combobox */}
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">
                  Select a Teacher or Vendor
                </label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => { setSearchOpen(!searchOpen); setSearchQuery(''); }}
                    className="w-full h-10 flex items-center justify-between px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all"
                  >
                    <span className={selectedMember ? 'text-slate-900' : 'text-slate-400'}>
                      {selectedMember
                        ? `${selectedMember.firstName} ${selectedMember.lastName}`
                        : 'Choose a member...'}
                    </span>
                    <ChevronsUpDown className="h-4 w-4 text-slate-400 flex-shrink-0" />
                  </button>

                  {searchOpen && (
                    <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
                      <div className="p-2">
                        <input
                          type="text"
                          autoFocus
                          placeholder="Search by name..."
                          value={searchQuery}
                          onChange={e => setSearchQuery(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] bg-white"
                        />
                      </div>
                      <div className="max-h-64 overflow-y-auto pb-1">
                        {!hasResults ? (
                          <div className="text-sm text-slate-400 py-4 text-center">No users found</div>
                        ) : (
                          <>
                            {filteredEmps.length > 0 && (
                              <>
                                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50">Teachers</div>
                                {filteredEmps.map(m => {
                                  const isAdded = addedUserIds.has(m.id);
                                  return (
                                    <button
                                      key={m.id}
                                      type="button"
                                      disabled={isAdded}
                                      onClick={() => { if (!isAdded) { setSelectedMember(m); setSearchOpen(false); } }}
                                      className={`w-full flex items-center gap-2 px-3 py-2.5 text-sm text-left transition-colors ${isAdded ? 'opacity-50 cursor-not-allowed bg-slate-50' : 'hover:bg-slate-100'}`}
                                    >
                                      <Check className={`h-4 w-4 flex-shrink-0 text-[#0F2D52] ${selectedMember?.id === m.id ? 'opacity-100' : 'opacity-0'}`} />
                                      <div className="flex-1 min-w-0">
                                        <div className="font-medium text-slate-900 truncate">{m.firstName} {m.lastName}</div>
                                        <div className="text-xs text-slate-400 truncate">{m.email}</div>
                                      </div>
                                      {isAdded
                                        ? <span className="shrink-0 rounded-full bg-green-50 px-2 py-0.5 text-[10px] font-bold text-green-700">Added</span>
                                        : <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">Teacher</span>}
                                    </button>
                                  );
                                })}
                              </>
                            )}

                            {filteredVendors.length > 0 && (
                              <>
                                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50">Vendors</div>
                                {filteredVendors.map(m => {
                                  const isAdded = addedUserIds.has(m.id);
                                  return (
                                    <button
                                      key={m.id}
                                      type="button"
                                      disabled={isAdded}
                                      onClick={() => { if (!isAdded) { setSelectedMember(m); setSearchOpen(false); } }}
                                      className={`w-full flex items-center gap-2 px-3 py-2.5 text-sm text-left transition-colors ${isAdded ? 'opacity-50 cursor-not-allowed bg-slate-50' : 'hover:bg-slate-100'}`}
                                    >
                                      <Check className={`h-4 w-4 flex-shrink-0 text-[#0F2D52] ${selectedMember?.id === m.id ? 'opacity-100' : 'opacity-0'}`} />
                                      <div className="flex-1 min-w-0">
                                        <div className="font-medium text-slate-900 truncate">{m.firstName} {m.lastName}</div>
                                        <div className="text-xs text-teal-600 truncate">{m.email}</div>
                                      </div>
                                      {isAdded
                                        ? <span className="shrink-0 rounded-full bg-green-50 px-2 py-0.5 text-[10px] font-bold text-green-700">Added</span>
                                        : <span className="shrink-0 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700">Vendor</span>}
                                    </button>
                                  );
                                })}
                              </>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Access level */}
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Access Level</label>
                <select
                  value={newAccessLevel}
                  onChange={e => setNewAccessLevel(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 bg-white text-sm px-3 text-slate-700 focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] outline-none"
                >
                  {ACCESS_LEVELS.map(l => <option key={l} value={l}>{l.charAt(0).toUpperCase() + l.slice(1)}</option>)}
                </select>
              </div>
            </div>

            <div className="flex gap-3 pt-4 mt-2 border-t border-slate-100">
              <Button variant="outline" className="flex-1" onClick={closeAddForm}>
                Cancel
              </Button>
              <Button
                className="flex-1 bg-[#0F2D52] hover:bg-[#0F2D52]/90 text-white"
                disabled={!selectedMember || adding}
                onClick={handleAdd}
              >
                {adding ? 'Adding...' : 'Add Member'}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
