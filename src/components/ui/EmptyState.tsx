import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export default function EmptyState({
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-blue-200 bg-blue-50/40 px-6 py-10 text-center">
      <p className="font-semibold text-blue-900">{title}</p>
      <p className="max-w-md text-sm text-blue-600">{description}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
