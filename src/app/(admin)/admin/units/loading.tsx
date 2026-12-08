import { Skeleton } from "@/components/ui/skeleton";

export default function AdminUnitsLoading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Memuat daftar unit dan zona">
      {/* Header + Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-10 w-32" />
          <Skeleton className="h-10 w-36" />
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-[#12141A] border border-[#262A36] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <Skeleton className="h-10 w-full lg:w-72" />
        <div className="flex flex-wrap items-center gap-2">
          {[0, 1, 2, 3].map((tab) => (
            <Skeleton key={tab} className="h-9 w-24" />
          ))}
        </div>
      </div>

      {/* Units Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((card) => (
          <div key={card} className="bg-[#12141A] border border-[#262A36] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-5 w-16" />
            </div>
            <Skeleton className="h-3.5 w-36" />
            <Skeleton className="h-3.5 w-28" />
            <div className="pt-2 border-t border-[#1F232E] flex items-center gap-2">
              <Skeleton className="h-8 flex-1" />
              <Skeleton className="h-8 w-8" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
