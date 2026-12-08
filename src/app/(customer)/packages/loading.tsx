import { Skeleton } from "@/components/ui/skeleton";

export default function CustomerPackagesLoading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Memuat paket jam">
      {/* Header */}
      <div className="space-y-2 pb-1">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>

      {/* 3-Column Summary Strip */}
      <div className="bg-[#12141A] border border-[#262A36] grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#1F232E]">
        {[0, 1, 2].map((i) => (
          <div key={i} className="p-5 space-y-2.5">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-3.5 w-40" />
          </div>
        ))}
      </div>

      {/* Paket Deposit Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="bg-[#12141A] border border-[#262A36]">
            <div className="p-5 space-y-3">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-7 w-28" />
              <Skeleton className="h-3.5 w-48" />
            </div>
            <div className="px-5 py-3.5 border-t border-[#1F232E]">
              <Skeleton className="h-10 w-full" />
            </div>
          </div>
        ))}
      </div>

      {/* Riwayat Mutasi Saldo Card */}
      <div className="bg-[#12141A] border border-[#262A36]">
        <div className="px-6 py-4 border-b border-[#1F232E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <Skeleton className="h-4 w-44" />
          <div className="grid grid-cols-2 sm:flex gap-1.5">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-9 w-full sm:w-24" />
            ))}
          </div>
        </div>
        <div className="divide-y divide-[#1F232E]">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="px-6 py-4 flex items-center justify-between gap-4">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-4 w-48 hidden sm:block" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
