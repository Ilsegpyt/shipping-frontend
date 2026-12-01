import Skeleton, { SkeletonStatus } from "../common/Skeleton";

export function DetailSkeleton({ fields = 6, label = "Loading details..." }) {
    return (
        <SkeletonStatus label={label}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {Array.from({ length: fields }, (_, index) => (
                    <div key={index} className="space-y-3 border border-brand-border bg-brand-surface p-4">
                        <Skeleton className="h-3 w-2/5" />
                        <Skeleton className="h-5 w-4/5" />
                    </div>
                ))}
            </div>
        </SkeletonStatus>
    );
}

export function ListSkeleton({ rows = 5, label = "Loading content..." }) {
    return (
        <SkeletonStatus label={label}>
            <div className="divide-y divide-brand-border">
                {Array.from({ length: rows }, (_, index) => (
                    <div key={index} className="flex items-center justify-between gap-4 px-5 py-4">
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                            <Skeleton className="h-4 w-4 shrink-0" />
                            <Skeleton className="h-4 w-40 max-w-full" />
                        </div>
                        <Skeleton className="h-5 w-16 shrink-0" />
                    </div>
                ))}
            </div>
        </SkeletonStatus>
    );
}
