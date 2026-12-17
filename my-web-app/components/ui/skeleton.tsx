import { cn } from "cn"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="skeleton" className={cn("animate-pulse rounded-md bg-muted", className)} {...props} />
}

const MapSkeleton = () => (
  <div role="status" aria-label="Loading map" className="relative h-full w-full overflow-hidden bg-[#E9ECE5]">
    <Skeleton className="h-full w-full rounded-none bg-[#DCE3D5]/70" />
    <Skeleton className="absolute top-4 left-4 h-11 w-64 max-w-[70%] rounded-full bg-white/80 shadow-sm sm:left-6" />
    <Skeleton className="absolute right-4 bottom-24 h-20 w-10 rounded-full bg-white/80 shadow-sm sm:bottom-6" />
  </div>
)

const SpotGridSkeleton = () => (
  <div role="status" aria-label="Loading spots" className="grid w-full grid-cols-2 gap-px overflow-hidden rounded-sm sm:grid-cols-3">
    {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="aspect-square w-full rounded-none" />)}
  </div>
)

const ProfileSkeleton = () => (
  <div role="status" aria-label="Checking account" className="mx-auto mt-6 flex w-full max-w-[470px] flex-col items-center gap-4">
    <Skeleton className="size-24 rounded-full" />
    <Skeleton className="h-10 w-full rounded-md" />
    <Skeleton className="h-10 w-full rounded-md" />
  </div>
)

export { Skeleton, MapSkeleton, SpotGridSkeleton, ProfileSkeleton }
