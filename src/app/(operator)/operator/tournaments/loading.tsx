import { Skeleton } from "@/components/ui/skeleton";

export default function OperatorTournamentsLoading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Memuat meja skor turnamen">
      {/* Header */}
      <div className="space-y-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>

      {/* Toolbar */}
      <div className="bg-[#12141A] border border-[#262A36] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <Skeleton className="h-10 w-full lg:w-72" />
        <div className="flex flex-wrap items-center gap-2">
          {[0, 1, 2].map((tab) => (
            <Skeleton key={tab} className="h-9 w-28" />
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
              <Skeleton className="h-3.5 w-40" />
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
