import { Skeleton } from "@/components/ui/skeleton";

export default function OperatorBoardLoading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Memuat control board operator">
      {/* Header + Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-10 w-32" />
          <Skeleton className="h-10 w-36" />
        </div>
      </div>

      {/* KPI Strip */}
      <div className="bg-[#12141A] border border-[#262A36] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#1F232E]">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="p-4 space-y-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-7 w-20" />
          </div>
        ))}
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

      {/* Unit Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((card) => (
          <div key={card} className="bg-[#12141A] border border-[#262A36] flex flex-col justify-between">
            <div className="p-4 border-b border-[#1F232E] flex items-center justify-between gap-2">
              <div className="space-y-1.5">
                <Skeleton className="h-5 w-20" />
                <Skeleton className="h-3.5 w-28" />
              </div>
              <Skeleton className="h-6 w-20" />
            </div>
            <div className="p-4 space-y-2.5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3.5 w-28" />
            </div>
            <div className="p-4 border-t border-[#1F232E]">
              <Skeleton className="h-9 w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
