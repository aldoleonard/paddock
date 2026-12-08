import { Skeleton } from "@/components/ui/skeleton";

export default function OperatorShiftLoading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Memuat ringkasan kasir dan shift">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-10 w-full sm:w-40" />
      </div>

      {/* Active Shift KPI Card */}
      <div className="bg-[#12141A] border border-[#262A36]">
        <div className="px-5 py-4 border-b border-[#1F232E] flex items-center justify-between gap-3">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-6 w-24" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#1F232E]">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="p-5 space-y-2">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-7 w-32" />
            </div>
          ))}
        </div>
      </div>

      {/* Shift History Table */}
      <div className="bg-[#12141A] border border-[#262A36]">
        <div className="px-5 py-4 border-b border-[#1F232E]">
          <Skeleton className="h-4 w-44" />
        </div>
        <div className="divide-y divide-[#1F232E]">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3.5 w-56 max-w-full" />
              </div>
              <div className="flex items-center gap-4">
                <Skeleton className="h-5 w-28" />
                <Skeleton className="h-5 w-24" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
