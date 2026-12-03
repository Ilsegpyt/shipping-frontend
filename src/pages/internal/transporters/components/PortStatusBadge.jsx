import { CheckCircle2 } from 'lucide-react';

const STATUS_STYLES = {
    Approved: 'bg-brand-success-soft text-brand-success border-brand-success-border',
    Draft: 'bg-brand-warning-soft text-brand-warning border-brand-warning-border',
    Rejected: 'bg-brand-danger-soft text-brand-danger border-brand-danger-border',
};

export function PortStatusBadge({ status }) {
    return (
        <span
            className={`inline-flex items-center gap-1 rounded-none border px-2.5 py-0.5 text-xs font-medium ${
                STATUS_STYLES[status] ?? 'bg-brand-surface-tint text-brand-muted border-brand-border'
            }`}
        >
            {status === 'Approved' && <CheckCircle2 className="h-3.5 w-3.5" />}
            {status}
        </span>
    );
}
