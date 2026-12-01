"use client";

export default function FullScreenLoading({
  label,
  description,
}: {
  label: string;
  description?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-white/70 backdrop-blur-sm"
    >
      <span className="h-10 w-10 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600" />
      <p className="text-sm font-semibold text-blue-950">{label}</p>
      {description ? (
        <p className="text-xs text-blue-600">{description}</p>
      ) : null}
    </div>
  );
}
