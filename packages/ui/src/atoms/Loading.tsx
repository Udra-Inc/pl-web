/** Grey bars where the content will be; screen readers get `label`. */
export function Loading({ label }: { label: string }) {
  return (
    <div className="grid gap-3" role="status">
      <span className="sr-only">{label}</span>
      <span className="loading w-3/4" />
      <span className="loading w-1/2" />
    </div>
  );
}
