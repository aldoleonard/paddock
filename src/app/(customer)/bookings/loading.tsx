import { Skeleton } from "@/components/ui/skeleton";

export default function CustomerBookingsLoading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Memuat daftar booking">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1">
        <div className="space-y-2">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-10 w-full sm:w-36" />
      </div>

      {/* Mode Switcher + Toolbar */}
      <div className="space-y-4">
        <Skeleton className="h-10 w-full sm:w-72" />
        <div className="bg-[#12141A] border border-[#262A36] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <Skeleton className="h-10 w-full lg:max-w-sm" />
          <div className="grid grid-cols-2 sm:flex gap-1.5 w-full lg:w-auto">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-9 w-full sm:w-24" />
            ))}
          </div>
        </div>
      </div>

      {/* Booking Pass Cards */}
      <div className="space-y-3.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="bg-[#12141A] border border-[#262A36]">
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-2.5 flex-1">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-4 w-28" />
                </div>
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-3.5 w-64 max-w-full" />
              </div>
              <div className="flex sm:flex-col sm:items-end justify-between gap-2">
                <Skeleton className="h-6 w-28" />
                <Skeleton className="h-9 w-32" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
