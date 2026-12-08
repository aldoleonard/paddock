import { Skeleton } from "@/components/ui/skeleton";

export default function CustomerBookingDetailLoading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Memuat detail booking">
      {/* Breadcrumb */}
      <Skeleton className="h-5 w-52" />

      {/* Main Ticket Card */}
      <div className="bg-[#12141A] border border-[#262A36]">
        <div className="p-5 sm:p-6 border-b border-[#1F232E] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-5 w-20" />
            </div>
            <Skeleton className="h-7 w-56" />
            <Skeleton className="h-4 w-44" />
          </div>
          <Skeleton className="h-14 w-36" />
        </div>

        {/* 4-Col Spec Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-[#1F232E]">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="p-4 sm:p-5 space-y-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-5 w-32" />
            </div>
          ))}
        </div>

        {/* Footer Actions */}
        <div className="px-5 sm:px-6 py-4 border-t border-[#1F232E] flex flex-wrap justify-end gap-2.5">
          <Skeleton className="h-10 w-36" />
          <Skeleton className="h-10 w-40" />
        </div>
      </div>
    </div>
  );
}
