
import { useId } from 'react';
import { X } from 'lucide-react';

import '../../../../components/dashboard/dashboard-ui.css';

const MODAL_WIDTH_CLASSES = {
    'max-w-md': 'max-w-md!',
    'max-w-2xl': 'max-w-2xl!',
    'max-w-5xl': 'max-w-5xl!',
};

export default function ModalShell({
    title,
    subtitle,
    onClose,
    maxWidth = 'max-w-2xl',
    children,
}) {
    const titleId = useId();
    const subtitleId = useId();

    return (
        <div className="ils-dashboard-modal-overlay">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={
                    subtitle ? subtitleId : undefined
                }
                className={`ils-dashboard-dialog ils-dashboard-modal-panel ${
                    MODAL_WIDTH_CLASSES[maxWidth] ?? 'max-w-2xl!'
                }`}
            >
                <div className="ils-dashboard-modal-header flex items-center justify-between gap-4">
                    <div className="min-w-0">
                        <h2
                            id={titleId}
                            className="text-lg font-semibold text-brand-text"
                        >
                            {title}
                        </h2>

                        {subtitle && (
                            <p
                                id={subtitleId}
                                className="mt-1 text-sm text-brand-muted"
                            >
                                {subtitle}
                            </p>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close modal"
                        className="shrink-0 rounded-none p-2 text-brand-neutral transition hover:bg-brand-surface-muted hover:text-brand-muted"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {children}
            </div>
        </div>
    );
}
