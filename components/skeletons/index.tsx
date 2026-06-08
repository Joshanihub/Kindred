export function AlertSkeleton() {
  return (
    <div className="space-y-3 p-4 border rounded-lg animate-pulse w-full max-w-md bg-white shadow-sm">
      <div className="h-6 bg-slate-200 rounded w-3/4" />
      <div className="h-4 bg-slate-200 rounded w-full" />
      <div className="h-4 bg-slate-200 rounded w-5/6" />
      <div className="h-8 bg-slate-200 rounded w-24 mt-4" />
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div className="space-y-4 p-6 border rounded-lg animate-pulse w-full bg-white shadow-sm">
      <div className="h-40 bg-slate-200 rounded w-full" />
      <div className="h-6 bg-slate-200 rounded w-3/4" />
      <div className="h-4 bg-slate-200 rounded w-full" />
      <div className="h-10 bg-slate-200 rounded w-32 mt-4" />
    </div>
  );
}

export function FormSkeleton() {
  return (
    <div className="space-y-4 animate-pulse w-full max-w-lg bg-white p-6 rounded-lg shadow-sm border">
      <div className="space-y-2">
        <div className="h-6 bg-slate-200 rounded w-1/3 mb-4" />
      </div>
      {[...Array(4)].map((_, i) => (
        <div key={i} className="space-y-2">
          <div className="h-4 bg-slate-200 rounded w-24" />
          <div className="h-12 bg-slate-200 rounded w-full" />
        </div>
      ))}
      <div className="h-12 bg-blue-300 rounded w-full mt-6" />
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2 animate-pulse w-full border rounded-lg p-4 bg-white shadow-sm">
      <div className="flex gap-4 pb-4 border-b">
        {[...Array(4)].map((_, j) => (
          <div key={j} className="h-6 bg-slate-200 rounded flex-1" />
        ))}
      </div>
      {[...Array(rows)].map((_, i) => (
        <div key={i} className="flex gap-4 py-3 border-b last:border-0">
          {[...Array(4)].map((_, j) => (
            <div key={j} className="h-4 bg-slate-200 rounded flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}
