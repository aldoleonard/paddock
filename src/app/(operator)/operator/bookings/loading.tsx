import { Skeleton } from "@/components/ui/skeleton";

export default function OperatorBookingsLoading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Memuat daftar reservasi hari ini">
      {/* Header + Date Selector */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-10 w-44" />
          <Skeleton className="h-10 w-32" />
        </div>
      </div>

      {/* Unified Toolbar + Table Card */}
      <div className="bg-[#12141A] border border-[#262A36]">
        <div className="p-4 border-b border-[#1F232E] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <Skeleton className="h-10 w-full lg:w-72" />
          <div className="flex flex-wrap items-center gap-2">
            {[0, 1, 2, 3, 4].map((tab) => (
              <Skeleton key={tab} className="h-9 w-24" />
            ))}
          </div>
        </div>

        <div className="divide-y divide-[#1F232E]">
          {[0, 1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-5 w-20" />
                </div>
                <Skeleton className="h-3.5 w-60 max-w-full" />
              </div>
              <div className="flex items-center gap-3">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-9 w-28" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
