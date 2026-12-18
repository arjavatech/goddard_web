import React from 'react';
import { CheckCircle, Trash2, X, XCircle } from 'lucide-react';
import { Button } from './button';

type Props = {
  count: number;
  reviewableCount?: number;
  onApprove?: () => void;
  onReject?: () => void;
  onDelete?: () => void;
  onClear: () => void;
  loading?: boolean;
  showApprove?: boolean;
  showReject?: boolean;
  showDelete?: boolean;
  extraActions?: React.ReactNode;
  hasSecureInSelection?: boolean;
};

export function BulkActionBar({
  count, reviewableCount, onApprove, onReject, onDelete, onClear, loading,
  showApprove = true, showReject = true, showDelete = true, extraActions,
  hasSecureInSelection = false,
}: Props) {
  if (count === 0) return null;
  const noReviewable = reviewableCount !== undefined && reviewableCount === 0;
  const someSkipped = reviewableCount !== undefined && reviewableCount > 0 && reviewableCount < count;
  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 shadow-2xl px-4 py-3">
      <div className="container mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-bold text-slate-700">{count} selected</span>
          {hasSecureInSelection && (
            <span className="text-xs text-rose-600 font-medium">Selection contains secure items — only SuperAdmin/Owner can review or delete these</span>
          )}
          {!hasSecureInSelection && noReviewable && (showApprove || showReject) && (
            <span className="text-xs text-rose-500 font-medium">No selected items have a submission — approve/reject not available</span>
          )}
          {!hasSecureInSelection && someSkipped && (
            <span className="text-xs text-amber-600">{count - reviewableCount!} item(s) with no submission will be skipped</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {showApprove && onApprove && (
            <Button size="sm" className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" onClick={onApprove} disabled={loading || noReviewable || someSkipped || hasSecureInSelection} title={hasSecureInSelection ? 'Selection contains secure items' : noReviewable ? 'No selected items have a submission to review' : someSkipped ? 'Deselect items with no submission to enable' : undefined}>
              <CheckCircle className="h-4 w-4 mr-1.5" /> Approve
            </Button>
          )}
          {showReject && onReject && (
            <Button size="sm" className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white" onClick={onReject} disabled={loading || noReviewable || someSkipped || hasSecureInSelection} title={hasSecureInSelection ? 'Selection contains secure items' : noReviewable ? 'No selected items have a submission to review' : someSkipped ? 'Deselect items with no submission to enable' : undefined}>
              <XCircle className="h-4 w-4 mr-1.5" /> Reject
            </Button>
          )}
          {showDelete && onDelete && (
            <Button size="sm" variant="outline" className="rounded-xl border-rose-200 text-rose-600 hover:bg-rose-50" onClick={onDelete} disabled={loading || hasSecureInSelection} title={hasSecureInSelection ? 'Selection contains secure items' : undefined}>
              <Trash2 className="h-4 w-4 mr-1.5" /> Delete
            </Button>
          )}
          {extraActions}
          <Button size="sm" variant="outline" className="rounded-xl" onClick={onClear} disabled={loading}>
            <X className="h-4 w-4 mr-1.5" /> Clear
          </Button>
        </div>
      </div>
    </div>
  );
}
