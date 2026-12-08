import { Skeleton } from "@/components/ui/skeleton";

export default function TournamentsCatalogLoading() {
  return (
    <div
      className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6"
      role="status"
      aria-busy="true"
      aria-label="Memuat katalog turnamen"
    >
      {/* Header */}
      <div className="space-y-2 pb-1">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>

      {/* Toolbar Card */}
      <div className="bg-[#12141A] border border-[#262A36] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <Skeleton className="h-10 w-full lg:max-w-sm" />
        <div className="grid grid-cols-2 sm:flex gap-1.5 w-full lg:w-auto">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-9 w-full sm:w-28" />
          ))}
        </div>
      </div>

      {/* 3-Column Tournament Cards Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="bg-[#12141A] border border-[#262A36] flex flex-col justify-between">
            <div>
              <Skeleton className="aspect-[16/9] w-full" />
              <div className="p-5 space-y-3">
                <Skeleton className="h-5 w-48" />
                <div className="flex justify-between gap-2">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3.5 w-20" />
                </div>
                <Skeleton className="h-1.5 w-full" />
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-[#1F232E] flex items-center justify-between">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-20" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
