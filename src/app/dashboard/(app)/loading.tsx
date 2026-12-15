import { Skeleton } from "@/components/ui/States";

/** Shown at once while a dashboard page loads. */
export default function Loading() {
  return (
    <div className="space-y-4 p-6" aria-hidden>
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-full max-w-xl" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
