import { AlertTriangle, CheckCircle2, HelpCircle, XCircle } from 'lucide-react';
import type { RealtimeMemberStatus, ScanResultStatus } from '../types';

export function MemberStatusTag({
  status,
  daysRemaining,
}: {
  status: RealtimeMemberStatus | ScanResultStatus;
  daysRemaining?: number;
}) {
  if (status === 'AKTIF') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        <span>MEMBER AKTIF{typeof daysRemaining === 'number' ? ` · ${daysRemaining} hr` : ''}</span>
      </span>
    );
  }
  if (status === 'AKAN_HABIS') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-300 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        <span>SEGERA HABIS{typeof daysRemaining === 'number' ? ` · ${daysRemaining} hr` : ''}</span>
      </span>
    );
  }
  if (status === 'KEDALUWARSA') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-red-50 text-red-800 border border-red-200 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
        <span>KEDALUWARSA</span>
      </span>
    );
  }
  if (status === 'NONAKTIF') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-zinc-100 text-zinc-700 border border-zinc-300 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
        <span>TIDAK AKTIF</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-zinc-100 text-zinc-700 border border-zinc-300 whitespace-nowrap">
      <HelpCircle className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
      <span>TIDAK DITEMUKAN</span>
    </span>
  );
}
