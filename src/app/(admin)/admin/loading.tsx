import { Skeleton } from "@/components/ui/skeleton";

export default function AdminAnalyticsLoading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Memuat ringkasan dan analitik admin">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-10 w-full sm:w-44" />
      </div>

      {/* 4-Column KPI Strip */}
      <div className="bg-[#12141A] border border-[#262A36] grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#1F232E]">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="p-5 space-y-2.5">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-7 w-36" />
            <Skeleton className="h-3.5 w-40" />
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-[#12141A] border border-[#262A36] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-4 w-24" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
        <div className="lg:col-span-5 bg-[#12141A] border border-[#262A36] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-20" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      </div>

      {/* Variance Alerts Strip */}
      <div className="bg-[#12141A] border border-[#262A36] px-5 py-4 flex items-center justify-between gap-3">
        <Skeleton className="h-4 w-56" />
        <Skeleton className="h-8 w-28" />
      </div>
    </div>
  );
}
