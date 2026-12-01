import Skeleton, { SkeletonStatus } from "./Skeleton";

export function TableSkeletonRows({ columns, rows = 5, label = "Loading records..." }) {
  return Array.from({ length: rows }, (_, row) => (
    <tr key={row} aria-hidden={row === 0 ? undefined : true}>
      {Array.from({ length: columns }, (_, col) => (
        <td key={col} className="px-4 py-5">
          {row === 0 && col === 0 && <span role="status" className="sr-only">{label}</span>}
          <Skeleton className={`h-4 ${col === 0 ? "w-2/3" : "w-4/5"}`} />
        </td>
      ))}
    </tr>
  ));
}

export default function TableSkeleton({ columns = 6, label = "Loading records..." }) {
  return (
    <SkeletonStatus label={label} className="overflow-hidden border border-brand-border bg-brand-surface">
      <div className="border-b border-brand-border p-5">
        <Skeleton className="h-5 w-40" />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] table-fixed">
          <tbody className="divide-y divide-brand-border">
            <TableSkeletonRows columns={columns} label={label} />
          </tbody>
        </table>
      </div>
    </SkeletonStatus>
  );
}
