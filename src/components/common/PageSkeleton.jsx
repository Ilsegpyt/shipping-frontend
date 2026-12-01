import Skeleton, { SkeletonStatus } from "./Skeleton";

function TextLines() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-11/12" />
      <Skeleton className="h-4 w-4/5" />
    </div>
  );
}

export function CardSkeleton({ count = 3, label = "Loading content...", home = false }) {
  return (
    <SkeletonStatus label={label}>
      <div className={`grid gap-5 lg:grid-cols-3 ${home ? "sm:grid-cols-2 sm:gap-6" : "md:grid-cols-2"}`}>
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className="flex h-full flex-col overflow-hidden border border-brand-border bg-brand-surface">
            <Skeleton className="aspect-[16/10] w-full" />
            <div className="space-y-4 p-5 sm:p-6">
              <Skeleton className="h-3 w-1/3" />
              <Skeleton className="h-5 w-4/5" />
              <TextLines />
              <Skeleton className="h-4 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </SkeletonStatus>
  );
}

export default function PageSkeleton({ label = "Loading page...", variant = "page" }) {
  if (variant === "portal") {
    return (
      <SkeletonStatus label={label} className="space-y-6 p-4 sm:p-6">
        <Skeleton className="h-8 w-48 max-w-full" />
        <Skeleton className="h-4 w-72 max-w-full" />
        <div className="space-y-5 border border-brand-border bg-brand-surface p-5">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-6 w-full" />
          ))}
        </div>
      </SkeletonStatus>
    );
  }
  if (variant === "home") {
    return (
      <SkeletonStatus label={label} className="bg-brand-surface">
        <div className="relative flex min-h-screen items-center bg-brand-bg">
          <Skeleton className="absolute inset-0" />
          <div className="relative mx-auto w-full max-w-7xl space-y-4 px-4 sm:px-6 lg:px-8">
            <Skeleton className="h-10 w-3/4 sm:w-1/2" strong />
            <Skeleton className="h-8 w-2/3 sm:w-2/5" strong />
            <Skeleton className="h-4 w-1/2" strong />
          </div>
        </div>
      </SkeletonStatus>
    );
  }
  return (
    <SkeletonStatus
  label={label}
  className={`bg-brand-surface ${variant === "page" ? "min-h-screen" : ""}`}
>
      <div className="relative flex min-h-[240px] items-center overflow-hidden bg-brand-bg sm:min-h-[280px] lg:min-h-[300px]">
        <Skeleton className="absolute inset-y-0 right-0 w-full sm:w-[60%] lg:w-[55%]" />
        <div className="relative mx-auto w-full max-w-7xl space-y-4 px-5 sm:px-8 lg:px-12">
          <Skeleton strong className="h-4 w-32" />
          <Skeleton strong className="h-9 w-2/3 sm:w-1/3" />
          <Skeleton strong className="h-4 w-1/2 sm:w-1/4" />
        </div>
      </div>
      {variant === "news" ? (
        <div className="mx-auto max-w-7xl px-6 py-20 sm:py-24 lg:px-8">
          <CardSkeleton />
        </div>
      ) : variant === "article" ? (
        <div className="mx-auto max-w-5xl px-6 py-16 sm:py-20 lg:px-8">
          <div className="overflow-hidden border border-brand-border">
            <Skeleton className="aspect-[16/9] w-full" />
            <div className="space-y-6 px-6 py-10 sm:px-10 sm:py-12">
              <Skeleton className="h-4 w-1/3" />
              <TextLines />
              <TextLines />
            </div>
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-7xl space-y-6 px-6 py-12 sm:px-8">
          <Skeleton className="h-7 w-1/3" />
          <TextLines />
          <TextLines />
        </div>
      )}
    </SkeletonStatus>
  );
}
