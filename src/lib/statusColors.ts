// Single source of truth for status colors, labels, and progress bar constants.
// All pages and components must import from here — do not define status colors inline.

export const DOC_STATUS_CONFIG: Record<string, {
  label: string;
  badge: string;       // bg + text Tailwind classes
  border: string;      // border Tailwind class
}> = {
  approved:          { label: 'Approved',                     badge: 'bg-emerald-50 text-emerald-700', border: 'border-emerald-200' },
  submitted:         { label: 'Submitted',                    badge: 'bg-blue-50 text-blue-700',       border: 'border-blue-200'    },
  pending:           { label: 'Upload required',              badge: 'bg-amber-50 text-amber-700',     border: 'border-amber-200'   },
  rejected:          { label: 'Re-upload required',           badge: 'bg-rose-50 text-rose-700',       border: 'border-rose-200'    },
  overdue:           { label: 'Overdue · upload required',    badge: 'bg-rose-50 text-rose-700',       border: 'border-rose-200'    },
  expired:           { label: 'Expired · re-upload required', badge: 'bg-rose-50 text-rose-700',       border: 'border-rose-200'    },
  manually_uploaded: { label: 'Uploaded',                     badge: 'bg-indigo-50 text-indigo-700',   border: 'border-indigo-200'  },
};

// Progress bar hex color constants — used for inline style={{ background }} in stacked bars
export const PROGRESS = {
  APPROVED: '#10b981',  // emerald-500 — approved / complete
  REVIEW:   '#3b82f6',  // blue-500    — submitted, waiting for admin review
  ACTION:   '#f59e0b',  // amber-400   — in review (forms) / upload required (docs)
  URGENT:   '#f97316',  // orange-500  — needs revision (forms) / pending upload (docs)
  CRITICAL: '#ef4444',  // red-500     — rejected / overdue / expired / needs attention
  DRAFT:    '#cbd5e1',  // slate-300   — not started / draft
} as const;

// Forms progress bar legend (4 segments: approved → in review → upload required → not started)
export const FORMS_PROGRESS_LEGEND = [
  { hex: PROGRESS.APPROVED, label: 'Approved' },
  { hex: PROGRESS.ACTION,   label: 'In review' },
  { hex: PROGRESS.URGENT,   label: 'Upload required' },
  { hex: PROGRESS.DRAFT,    label: 'Not started' },
] as const;

// Documents progress bar legend (4 segments: approved → in review → upload required → needs attention)
export const DOCS_PROGRESS_LEGEND = [
  { hex: PROGRESS.APPROVED,  label: 'Approved' },
  { hex: PROGRESS.REVIEW,    label: 'In review' },
  { hex: PROGRESS.URGENT,    label: 'Upload required' },
  { hex: PROGRESS.CRITICAL,  label: 'Needs attention' },
] as const;
