import { Skeleton } from "@/components/ui/skeleton";

export default function CustomerDashboardLoading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Memuat ringkasan akun">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1">
        <div className="space-y-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-10 w-full sm:w-40" />
      </div>

      {/* Hero Row: Booking Terdekat + Saldo Paket Jam */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-[#12141A] border border-[#262A36] flex flex-col justify-between">
          <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-4 w-24" />
          </div>
          <div className="p-5 sm:p-6 space-y-3">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
          <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E]">
            <Skeleton className="h-10 w-full" />
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#12141A] border border-[#262A36] flex flex-col justify-between">
          <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="p-5 sm:p-6 space-y-2.5">
            <Skeleton className="h-9 w-36" />
            <Skeleton className="h-4 w-56 max-w-full" />
          </div>
          <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E]">
            <Skeleton className="h-10 w-full" />
          </div>
        </div>
      </div>

      {/* Main Lagi + Sesi Terakhir */}
      <div className="bg-[#12141A] border border-[#262A36] grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#1F232E]">
        {[0, 1].map((col) => (
          <div key={col} className="p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3.5 w-24" />
            </div>
            <Skeleton className="h-16 w-full" />
          </div>
        ))}
      </div>

      {/* Member Loyalty Card */}
      <div className="bg-[#12141A] border border-[#262A36]">
        <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Skeleton className="h-10 w-10 shrink-0" />
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3.5 w-60 max-w-full" />
            </div>
          </div>
          <Skeleton className="hidden sm:block h-8 w-28" />
        </div>
        <div className="p-5 sm:p-6 space-y-3">
          <Skeleton className="h-2 w-full" />
          <div className="flex justify-between gap-2">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-3.5 w-24" />
          </div>
        </div>
      </div>
    </div>
  );
}
