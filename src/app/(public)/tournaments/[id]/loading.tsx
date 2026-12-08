import { Skeleton } from "@/components/ui/skeleton";

export default function TournamentDetailLoading() {
  return (
    <div
      className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6"
      role="status"
      aria-busy="true"
      aria-label="Memuat detail turnamen"
    >
      {/* Breadcrumb */}
      <Skeleton className="h-5 w-64 max-w-full" />

      {/* Hero Card */}
      <div className="bg-[#12141A] border border-[#262A36] grid grid-cols-1 lg:grid-cols-12">
        <Skeleton className="lg:col-span-5 aspect-[16/9] lg:aspect-auto lg:min-h-[260px] w-full" />
        <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-5 w-24" />
            </div>
            <Skeleton className="h-8 w-72 max-w-full" />
            <Skeleton className="h-4 w-full max-w-lg" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-3 border-t border-[#1F232E]">
            {[0, 1, 2].map((i) => (
              <div key={i} className="space-y-1.5">
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="h-5 w-28" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 2-Column Body: Hadiah & Peraturan + Aksi Daftar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-5">
          <div className="bg-[#12141A] border border-[#262A36] p-5 sm:p-6 space-y-4">
            <Skeleton className="h-4 w-40" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          </div>

          <div className="bg-[#12141A] border border-[#262A36] p-5 sm:p-6 space-y-3">
            <Skeleton className="h-4 w-44" />
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-4 w-full max-w-xl" />
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 bg-[#12141A] border border-[#262A36] p-5 sm:p-6 space-y-4 h-fit">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-2 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </div>
    </div>
  );
}
