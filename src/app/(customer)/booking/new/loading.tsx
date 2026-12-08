import { Skeleton } from "@/components/ui/skeleton";

export default function NewBookingLoading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Memuat formulir booking">
      {/* Header */}
      <div className="space-y-2 pb-1">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>

      {/* 2-Column Booking Wizard */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
        <div className="space-y-5">
          {/* Step 1: Pilih Zona & Unit */}
          <div className="bg-[#12141A] border border-[#262A36] p-5 sm:p-6 space-y-4">
            <Skeleton className="h-4 w-36" />
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          </div>

          {/* Step 2: Tanggal & Slot Jam */}
          <div className="bg-[#12141A] border border-[#262A36] p-5 sm:p-6 space-y-4">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-12 w-full" />
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {Array.from({ length: 12 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          </div>
        </div>

        {/* Sticky Summary Panel */}
        <div className="bg-[#12141A] border border-[#262A36]">
          <div className="px-6 py-4 border-b border-[#1F232E]">
            <Skeleton className="h-4 w-40" />
          </div>
          <div className="p-6 space-y-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex justify-between gap-2">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-3.5 w-28" />
              </div>
            ))}
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
