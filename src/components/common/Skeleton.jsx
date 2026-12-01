export default function Skeleton({ className = "", dark = false, strong = false }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none motion-safe:animate-pulse ${dark ? "bg-brand-primary/70 sm:bg-brand-surface-muted" : strong ? "bg-brand-neutral/35" : "bg-brand-surface-muted"} ${className}`}
    />
  );
}

export function SkeletonStatus({ label = "Loading...", children, className = "" }) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}
