import { useState } from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';
import { cn } from '../../../lib/utils';
import type { TaskItem } from '../../../services/api/tasks';

interface Props {
  tasks: TaskItem[];
  onTaskClick: (taskId: string) => void;
  onTaskUpdate: (taskId: string, update: { status?: string; priority?: string; assignedTo?: string | null }) => void;
}

const STATUSES = ['scheduled', 'todo', 'in_progress', 'in_review', 'done', 'cancelled'];
const PRIORITIES = ['none', 'low', 'medium', 'high', 'critical'];

const PRIORITY_COLOR: Record<string, string> = {
  critical: 'bg-red-100 text-red-700',
  high: 'bg-orange-100 text-orange-700',
  medium: 'bg-yellow-100 text-yellow-700',
  low: 'bg-slate-100 text-slate-500',
  none: 'bg-slate-50 text-slate-400',
};

const STATUS_COLOR: Record<string, string> = {
  scheduled:   'bg-indigo-50 text-indigo-600',
  todo:        'bg-slate-100 text-slate-600',
  in_progress: 'bg-blue-100 text-blue-700',
  in_review:   'bg-purple-100 text-purple-700',
  done:        'bg-green-100 text-green-700',
  cancelled:   'bg-slate-100 text-slate-400 line-through',
};

type SortField = 'taskNumber' | 'title' | 'status' | 'priority' | 'assignedToName' | 'dueDate';

function formatDue(dueDate: string | null): { label: string; overdue: boolean } {
  if (!dueDate) return { label: '—', overdue: false };
  const d = new Date(dueDate);
  const overdue = d < new Date();
  return {
    label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    overdue,
  };
}

function displayStatus(s: string) {
  return s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

export function ProjectListView({ tasks, onTaskClick, onTaskUpdate }: Props) {
  const [sortField, setSortField] = useState<SortField>('taskNumber');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState('');

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('asc'); }
  };

  const sorted = [...tasks].sort((a, b) => {
    let av: string | number = a[sortField] ?? '';
    let bv: string | number = b[sortField] ?? '';
    if (sortField === 'taskNumber') { av = a.taskNumber; bv = b.taskNumber; }
    const cmp = av < bv ? -1 : av > bv ? 1 : 0;
    return sortDir === 'asc' ? cmp : -cmp;
  });

  const toggleAll = () => {
    if (selected.size === sorted.length) setSelected(new Set());
    else setSelected(new Set(sorted.map(t => t.id)));
  };

  const toggleOne = (id: string) => {
    setSelected(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });
  };

  const applyBulk = async () => {
    if (!bulkStatus) return;
    for (const id of selected) await onTaskUpdate(id, { status: bulkStatus });
    setSelected(new Set());
    setBulkStatus('');
  };

  const SortIcon = ({ field }: { field: SortField }) => (
    sortField === field
      ? (sortDir === 'asc' ? <ChevronUp className="w-3 h-3 inline ml-0.5" /> : <ChevronDown className="w-3 h-3 inline ml-0.5" />)
      : <ChevronUp className="w-3 h-3 inline ml-0.5 opacity-25" />
  );

  const thCls = 'px-3 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide cursor-pointer hover:text-slate-700 select-none whitespace-nowrap';

  return (
    <div className="flex flex-col h-full">
      {selected.size > 0 && (
        <div className="flex items-center gap-3 px-4 py-2.5 bg-[#EFF5FB] border-b border-[#0F2D52]/10">
          <span className="text-sm text-slate-700 font-medium">{selected.size} selected</span>
          <select
            value={bulkStatus}
            onChange={e => setBulkStatus(e.target.value)}
            className="text-sm border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15"
          >
            <option value="">Change status to…</option>
            {STATUSES.map(s => <option key={s} value={s}>{displayStatus(s)}</option>)}
          </select>
          <button
            onClick={applyBulk}
            disabled={!bulkStatus}
            className="text-sm px-3 py-1.5 rounded-lg bg-[#0F2D52] text-white hover:bg-[#0F2D52]/90 disabled:opacity-50 transition-colors"
          >
            Apply
          </button>
          <button onClick={() => setSelected(new Set())} className="text-sm text-slate-500 hover:text-slate-700 ml-auto">
            Clear
          </button>
        </div>
      )}

      <div className="flex-1 overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10">
            <tr>
              <th className="px-3 py-0 h-10 flex items-center">
                <input
                  type="checkbox"
                  checked={selected.size === sorted.length && sorted.length > 0}
                  onChange={toggleAll}
                  className="rounded border-slate-300"
                />
              </th>
              <th className={thCls} onClick={() => toggleSort('taskNumber')}>#<SortIcon field="taskNumber" /></th>
              <th className={thCls} onClick={() => toggleSort('title')}>Title<SortIcon field="title" /></th>
              <th className={thCls} onClick={() => toggleSort('status')}>Status<SortIcon field="status" /></th>
              <th className={thCls} onClick={() => toggleSort('priority')}>Priority<SortIcon field="priority" /></th>
              <th className={thCls} onClick={() => toggleSort('assignedToName')}>Assignee<SortIcon field="assignedToName" /></th>
              <th className={thCls} onClick={() => toggleSort('dueDate')}>Due<SortIcon field="dueDate" /></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sorted.length === 0 && (
              <tr><td colSpan={7} className="text-center py-12 text-slate-400 text-sm">No tasks</td></tr>
            )}
            {sorted.map(task => {
              const { label: dueLabel, overdue } = formatDue(task.dueDate);
              return (
                <tr key={task.id} className={cn('hover:bg-slate-50 transition-colors', selected.has(task.id) && 'bg-blue-50/50')}>
                  <td className="px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={selected.has(task.id)}
                      onChange={() => toggleOne(task.id)}
                      className="rounded border-slate-300"
                    />
                  </td>
                  <td className="px-3 py-2.5 text-xs text-slate-400 font-mono whitespace-nowrap">#{task.taskNumber}</td>
                  <td className="px-3 py-2.5 max-w-xs">
                    <button
                      onClick={() => onTaskClick(task.id)}
                      className="text-left text-sm font-medium text-slate-800 hover:text-[#0F2D52] transition-colors truncate block max-w-xs"
                    >
                      {task.title}
                    </button>
                  </td>
                  <td className="px-3 py-2.5">
                    <select
                      value={task.status}
                      onChange={e => onTaskUpdate(task.id, { status: e.target.value })}
                      onClick={e => e.stopPropagation()}
                      className={cn('text-xs font-medium rounded-full px-2.5 py-0.5 border-0 focus:outline-none cursor-pointer', STATUS_COLOR[task.status] ?? 'bg-slate-100 text-slate-600')}
                    >
                      {STATUSES.map(s => <option key={s} value={s}>{displayStatus(s)}</option>)}
                    </select>
                  </td>
                  <td className="px-3 py-2.5">
                    <select
                      value={task.priority}
                      onChange={e => onTaskUpdate(task.id, { priority: e.target.value })}
                      onClick={e => e.stopPropagation()}
                      className={cn('text-xs font-medium rounded-full px-2.5 py-0.5 border-0 focus:outline-none cursor-pointer capitalize', PRIORITY_COLOR[task.priority] ?? 'bg-slate-100 text-slate-500')}
                    >
                      {PRIORITIES.map(p => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
                    </select>
                  </td>
                  <td className="px-3 py-2.5 text-sm text-slate-600 whitespace-nowrap">
                    {task.assignedToName ?? <span className="text-slate-300">—</span>}
                  </td>
                  <td className={cn('px-3 py-2.5 text-sm whitespace-nowrap', overdue ? 'text-red-500 font-medium' : 'text-slate-500')}>
                    {dueLabel}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
