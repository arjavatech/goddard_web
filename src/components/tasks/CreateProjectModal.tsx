import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../ui/dialog';
import { Button } from '../ui/button';
import { AsyncButton } from '../ui/async-button';
import { createProject, type TaskProjectItem } from '../../services/api/tasks';
import { useToast } from '../../contexts/ToastContext';

interface Props {
  open: boolean;
  onClose: () => void;
  schoolId?: string;
  onCreated: (project: TaskProjectItem) => void;
}

export function CreateProjectModal({ open, onClose, schoolId, onCreated }: Props) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const { showToast } = useToast();

  const handleSubmit = async () => {
    if (!name.trim()) return;
    try {
      const project = await createProject({ name: name.trim(), description: description.trim() || undefined, schoolId });
      onCreated(project);
      setName('');
      setDescription('');
      onClose();
    } catch {
      showToast('error', 'Failed to create project');
    }
  };

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New Project</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Project Name <span className="text-red-500">*</span></label>
            <input
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52]"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Enrollment Drive 2026"
              autoFocus
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] resize-none"
              rows={3}
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Optional description…"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <AsyncButton onClick={handleSubmit} disabled={!name.trim()}>Create Project</AsyncButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
