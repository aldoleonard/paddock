import { Skeleton } from "@/components/ui/skeleton";

export default function AdminPricingLoading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Memuat pengaturan tarif dan paket">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-10 w-full sm:w-40" />
      </div>

      {/* Tabs Bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#1F232E] pb-3">
        {[0, 1, 2, 3].map((tab) => (
          <Skeleton key={tab} className="h-9 w-32" />
        ))}
      </div>

      {/* Pricing Cards / Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {[0, 1, 2, 3, 4, 5].map((card) => (
          <div key={card} className="bg-[#12141A] border border-[#262A36] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-5 w-16" />
            </div>
            <Skeleton className="h-7 w-36" />
            <Skeleton className="h-3.5 w-48 max-w-full" />
            <div className="pt-3 border-t border-[#1F232E] flex items-center gap-2">
              <Skeleton className="h-9 flex-1" />
              <Skeleton className="h-9 w-20" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
