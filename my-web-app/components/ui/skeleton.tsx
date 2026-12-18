import { cn } from "cn"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn(
        "relative overflow-hidden rounded-md bg-slate-200/80 before:absolute before:inset-0 before:-translate-x-full before:animate-[shimmer_1.4s_infinite] before:bg-gradient-to-r before:from-transparent before:via-white/60 before:to-transparent",
        className,
      )}
      {...props}
    />
  )
}

const MapSkeleton = () => (
  <div
    role="status"
    aria-label="Loading map"
    className="relative h-full w-full overflow-hidden bg-[#E9ECE5]"
  >
    <Skeleton className="h-full w-full rounded-none bg-slate-200/80" />
  </div>
);

const SpotGridSkeleton = () => (
  <div
    role="status"
    aria-label="Loading spots"
    className="grid w-full grid-cols-2 gap-1.5 overflow-hidden rounded-lg sm:grid-cols-3"
  >
    {Array.from({ length: 6 }).map((_, i) => (
      <Skeleton
        key={i}
        className="aspect-square w-full rounded-md sm:aspect-[4/3]"
      />
    ))}
  </div>
)

const ProfileSkeleton = () => (
  <div
    role="status"
    aria-label="Checking account"
    className="mx-auto mt-6 flex w-full max-w-[470px] flex-col items-center gap-4"
  >
    <Skeleton className="size-24 rounded-full" />
    <Skeleton className="h-10 w-full rounded-md" />
    <Skeleton className="h-10 w-full rounded-md" />
  </div>
)

export { Skeleton, MapSkeleton, SpotGridSkeleton, ProfileSkeleton }