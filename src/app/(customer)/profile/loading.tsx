import { Skeleton } from "@/components/ui/skeleton";

export default function CustomerProfileLoading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Memuat profil akun">
      {/* Header */}
      <div className="space-y-2 pb-1">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>

      {/* 2-Column Profile Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-[#12141A] border border-[#262A36] p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-3.5 pb-4 border-b border-[#1F232E]">
            <Skeleton className="h-12 w-12 shrink-0" />
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3.5 w-52" />
            </div>
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
          <Skeleton className="h-10 w-40" />
        </div>

        <div className="lg:col-span-5 bg-[#12141A] border border-[#262A36] p-5 sm:p-6 space-y-5">
          <Skeleton className="h-4 w-36" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
    </div>
  );
}
