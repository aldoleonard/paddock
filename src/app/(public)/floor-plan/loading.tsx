import { Skeleton } from "@/components/ui/skeleton";

export default function FloorPlanLoading() {
  return (
    <div
      className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6"
      role="status"
      aria-busy="true"
      aria-label="Memuat denah unit live"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1">
        <div className="space-y-2">
          <Skeleton className="h-8 w-52" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-10 w-full sm:w-44" />
      </div>

      {/* Filter / Legend Toolbar */}
      <div className="bg-[#12141A] border border-[#262A36] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-8 w-24" />
          ))}
        </div>
        <Skeleton className="h-9 w-full sm:w-44" />
      </div>

      {/* Floor Plan Arena Skeleton */}
      <div className="bg-[#12141A] border border-[#262A36] p-5 sm:p-6 space-y-6">
        {/* VIP Top Row */}
        <div className="space-y-2.5">
          <Skeleton className="h-4 w-28" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        </div>

        {/* Left & Right Wings */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[0, 1].map((wing) => (
            <div key={wing} className="space-y-2.5">
              <Skeleton className="h-4 w-32" />
              <div className="grid grid-cols-2 gap-2.5">
                {[0, 1, 2, 3, 4, 5].map((u) => (
                  <Skeleton key={u} className="h-16 w-full" />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
