import { MapSkeleton } from "@/components/ui/skeleton";

export default function MapLoading() {
  return (
    <main className="relative flex min-h-0 flex-1 overflow-hidden bg-[#E9ECE5]">
      <MapSkeleton />
    </main>
  );
}