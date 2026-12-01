/** Small SOCADEL loader for buttons while an action runs. */
export function MiniSpinner({ className = '' }: { className?: string }) {
  return (
    <span className={`relative mr-1 inline-block h-4 w-4 align-middle ${className}`} aria-hidden="true">
      <span className="absolute inset-0 animate-spin rounded-full border-2 border-white/40 border-t-white" />
    </span>
  );
}
