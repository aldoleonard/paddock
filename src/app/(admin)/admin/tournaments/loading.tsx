import { Skeleton } from "@/components/ui/skeleton";

export default function AdminTournamentsLoading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Memuat manajemen turnamen">
      {/* Header + CTA */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-10 w-full sm:w-44" />
      </div>

      {/* Filter Toolbar */}
      <div className="bg-[#12141A] border border-[#262A36] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <Skeleton className="h-10 w-full lg:w-72" />
        <div className="flex flex-wrap items-center gap-2">
          {[0, 1, 2, 3, 4].map((tab) => (
            <Skeleton key={tab} className="h-9 w-24" />
          ))}
        </div>
      </div>

      {/* Tournament Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {[0, 1, 2].map((card) => (
          <div key={card} className="bg-[#12141A] border border-[#262A36] flex flex-col justify-between">
            <Skeleton className="h-40 w-full" />
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-5 w-20" />
              </div>
              <Skeleton className="h-5 w-52 max-w-full" />
              <Skeleton className="h-3.5 w-44" />
            </div>
            <div className="p-4 border-t border-[#1F232E]">
              <Skeleton className="h-10 w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
