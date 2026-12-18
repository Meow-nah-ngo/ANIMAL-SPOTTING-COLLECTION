"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { ArrowLeft, Bookmark, Grid3X3 } from "lucide-react";
import { toast } from "sonner";
import axiosInstance from "@/utils/axiosInstance";
import { useAuth } from "@/context/AuthContext";
import GuestProfileContent from "@/components/auth/GuestProfileContent";
import type { SpotPinData } from "@/components/MapComponent";
import CollectionSpotGrid from "@/components/collection/CollectionSpotGrid";
import CollectionSpotPost from "@/components/collection/CollectionSpotPost";
import DeleteSpotDialog from "@/components/collection/DeleteSpotDialog";
import { MapSkeleton, ProfileSkeleton } from "@/components/ui/skeleton";
import {
  type CollectionProfile,
  type CollectionSpotResponse,
  type UpdateSpotPayload,
  toCollectionSpot,
} from "./utils";

const SpotModal = dynamic(() => import("@/components/spotModal/SpotModal"), {
  ssr: false,
});
const SpotPhotoViewerModal = dynamic(
  () => import("@/components/map/SpotPhotoViewerModal"),
  { ssr: false },
);
const MapComponent = dynamic(() => import("@/components/MapComponent"), {
  ssr: false,
  loading: () => <MapSkeleton />,
});

const ignoreMapClick = () => undefined;

type CollectionTab = "my" | "saved";

export default function Collection() {
  const { user } = useAuth();
  return <CollectionContent key={user?.userId ?? "guest"} />;
}

function CollectionContent() {
  const { user, isLoading, setUser } = useAuth();
  const authStatus = isLoading ? "checking" : user ? "member" : "guest";
  const profile = useMemo<CollectionProfile | null>(
    () =>
      user
        ? {
            username: user.username,
            email: user.email,
            avatar: user.profileImage ?? "",
          }
        : null,
    [user],
  );

  const [activeTab, setActiveTab] = useState<CollectionTab>("my");
  const [spots, setSpots] = useState<SpotPinData[] | null>(null);
  const [savedSpots, setSavedSpots] = useState<SpotPinData[] | null>(null);
  const [collectionError, setCollectionError] = useState<string | null>(null);
  const [savedError, setSavedError] = useState<string | null>(null);
  const [collectionCheck, setCollectionCheck] = useState(0);
  const [savedCheck, setSavedCheck] = useState(0);
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [editingSpot, setEditingSpot] = useState<SpotPinData | null>(null);
  const [deletingSpot, setDeletingSpot] = useState<SpotPinData | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [photoViewerImages, setPhotoViewerImages] = useState<string[]>([]);
  const [photoViewerOpen, setPhotoViewerOpen] = useState(false);
  const [initialPhotoIndex, setInitialPhotoIndex] = useState(0);

  const gridScrollRef = useRef<HTMLDivElement>(null);
  const detailScrollRef = useRef<HTMLDivElement>(null);
  const gridPosition = useRef<{ spotId: string; scrollTop: number } | null>(
    null,
  );

  // โหลด My Spots
  useEffect(() => {
    const owner = profile;
    if (authStatus !== "member" || !owner) return;

    const controller = new AbortController();

    async function loadCollection(currentOwner: CollectionProfile) {
      try {
        const response = await axiosInstance.get<{
          success: boolean;
          data: CollectionSpotResponse[];
        }>("/api/collection", {
          withCredentials: true,
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        const result = response.data;
        if (result.success !== true || !Array.isArray(result.data)) {
          throw new Error("Invalid collection response");
        }

        setSpots(result.data.map((spot) => toCollectionSpot(spot, currentOwner)));
        setCollectionError(null);
      } catch (error) {
        if (controller.signal.aborted) return;

        setSpots(null);
        if (isAxiosError(error) && error.response?.status === 401) {
          setSelectedSpotId(null);
          setUser(null);
          return;
        }

        setCollectionError("Unable to load your spots. Please try again.");
      }
    }

    void loadCollection(owner);
    return () => controller.abort();
  }, [authStatus, profile, collectionCheck, setUser]);

  // โหลด Saved Spots
  useEffect(() => {
    if (authStatus !== "member") return;

    const controller = new AbortController();

    async function loadSavedSpots() {
      try {
        const response = await axiosInstance.get<{
          success: boolean;
          data: (CollectionSpotResponse & {
            user?: { userId?: number; username?: string; profileImage?: string };
          })[];
        }>("/api/collection/saved", {
          withCredentials: true,
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        const result = response.data;
        if (result.success !== true || !Array.isArray(result.data)) {
          throw new Error("Invalid saved spots response");
        }

        setSavedSpots(
          result.data.map((spot) => {
            const authorOwner: CollectionProfile = {
              username: spot.user?.username || "Spotter",
              email: "",
              avatar: spot.user?.profileImage || "",
            };
            return {
              ...toCollectionSpot(spot, authorOwner),
              isBookmarked: true,
              author: {
                userId: spot.user?.userId,
                name: authorOwner.username,
                avatar: authorOwner.avatar,
              },
            } as SpotPinData;
          }),
        );
        setSavedError(null);
      } catch (error) {
        if (controller.signal.aborted) return;

        setSavedSpots(null);
        if (isAxiosError(error) && error.response?.status === 401) {
          setSelectedSpotId(null);
          setUser(null);
          return;
        }

        setSavedError("Unable to load saved spots. Please try again.");
      }
    }

    void loadSavedSpots();
    return () => controller.abort();
  }, [authStatus, savedCheck, setUser]);

  useLayoutEffect(() => {
    if (authStatus !== "member") return;

    if (selectedSpotId) {
      const scroller = detailScrollRef.current;
      const post = document.getElementById(`collection-post-${selectedSpotId}`);
      if (!scroller || !post) return;

      scroller.scrollTop = post.previousElementSibling
        ? scroller.scrollTop +
          post.getBoundingClientRect().top -
          scroller.getBoundingClientRect().top -
          16
        : 0;
      post.focus({ preventScroll: true });
    } else if (gridPosition.current) {
      const { spotId, scrollTop } = gridPosition.current;
      if (gridScrollRef.current) gridScrollRef.current.scrollTop = scrollTop;
      document
        .getElementById(`collection-spot-${spotId}`)
        ?.focus({ preventScroll: true });
      gridPosition.current = null;
    }
  }, [authStatus, selectedSpotId]);

  function openSpot(spotId: string) {
    gridPosition.current = {
      spotId,
      scrollTop: gridScrollRef.current?.scrollTop ?? 0,
    };
    setPhotoViewerOpen(false);
    setSelectedSpotId(spotId);
  }

  const displayedSpots = activeTab === "my" ? spots : savedSpots;
  const displayedError = activeTab === "my" ? collectionError : savedError;

  const selectedSpot =
    authStatus === "member"
      ? displayedSpots?.find((spot) => spot.id === selectedSpotId)
      : undefined;

  const animalPinMap = useMemo(() => {
    const map: Record<string, string> = {};
    const allSpots = [...(spots ?? []), ...(savedSpots ?? [])];
    allSpots.forEach((spot) => {
      spot.animals?.forEach((animal) => {
        const key = animal.name.trim().toLowerCase();
        if (key && animal.animalImagePin) {
          map[key] = animal.animalImagePin;
        }
      });
    });
    return map;
  }, [spots, savedSpots]);

  const profileSummary = {
    avatar: profile?.avatar ?? "",
    name: profile?.username ?? "FirstName LastName",
    email: profile?.email ?? "name@example.com",
    spottingCount: spots ? `${spots.length}` : "—",
  };

  async function handleUpdateSpot(updatedData: UpdateSpotPayload) {
    if (!editingSpot) return;

    const finalTitle = updatedData.title.trim()
      ? updatedData.title.trim()
      : updatedData.animals.length > 0
        ? `${updatedData.animals[0].name} Spot`
        : editingSpot.title;

    try {
      const newlyUploadedUrls: string[] = [];
      const batchSize = 4;

      for (let i = 0; i < updatedData.images.length; i += batchSize) {
        const batch = updatedData.images.slice(i, i + batchSize);

        const batchUrls = await Promise.all(
          batch.map(async (file) => {
            const presignRes = await axiosInstance.post(
              "/api/spots/presigned-url",
              {
                fileSize: file.size,
                fileType: file.type,
              },
            );

            const data = presignRes.data?.data;
            if (!data?.uploadUrl || !data?.publicUrl) {
              throw new Error("ไม่ได้รับ URL สำหรับอัปโหลดจากเซิร์ฟเวอร์");
            }

            const uploadRes = await fetch(data.uploadUrl, {
              method: "PUT",
              headers: {
                "Content-Type": file.type,
              },
              body: file,
            });

            if (!uploadRes.ok) {
              const errText = await uploadRes.text();
              console.error("R2 Upload Failed:", uploadRes.status, errText);
              throw new Error(
                `Failed to upload image to R2 (${uploadRes.status})`,
              );
            }
            return data.publicUrl as string;
          }),
        );
        newlyUploadedUrls.push(...batchUrls);
      }

      const existingUrls = updatedData.existingImageUrls ?? [];
      const finalPhotoUrls = [...existingUrls, ...newlyUploadedUrls];
      const mappedAnimals = updatedData.animals.map((a) => ({
        animalId: a.animalId,
      }));

      const response = await axiosInstance.put(`/api/spots/${editingSpot.id}`, {
        title: finalTitle,
        description: updatedData.description,
        address: updatedData.address,
        photoUrls: finalPhotoUrls,
        animals: mappedAnimals,
        date: updatedData.date.toISOString(),
      });

      setSpots((prev) =>
        prev
          ? prev.map((spot) =>
              spot.id !== editingSpot.id
                ? spot
                : {
                    ...spot,
                    title: finalTitle,
                    description: updatedData.description,
                    address: updatedData.address,
                    images: finalPhotoUrls,
                    photoUrl: finalPhotoUrls[0] || "",
                    animals: updatedData.animals,
                    category: updatedData.animals.map((a) =>
                      a.name.toLowerCase(),
                    ),
                    date: updatedData.date.toISOString(),
                  },
            )
          : null,
      );

      toast.success(response.data?.message || "Spot updated successfully!");
      setEditingSpot(null);
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 401) {
        setUser(null);
        toast.error("Session expired. Please log in again.");
        throw err;
      }
      if (isAxiosError(err) && err.response?.data?.message) {
        toast.error(err.response.data.message);
      } else {
        toast.error("Unable to update spot. Please check your connection.");
      }
      throw err;
    }
  }

  async function handleDeleteSpot() {
    if (!deletingSpot || isDeleting) return;
    try {
      setIsDeleting(true);
      await axiosInstance.delete(`/api/spots/${deletingSpot.id}`, {
        withCredentials: true,
      });
      setSpots((prev) => prev?.filter((s) => s.id !== deletingSpot.id) ?? null);
      if (selectedSpotId === deletingSpot.id) {
        setSelectedSpotId(null);
      }
      toast.success("Spot deleted");
      setDeletingSpot(null);
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 401) {
        setUser(null);
      }
      toast.error("Failed to delete spot. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <main className="relative isolate flex min-h-0 flex-1 overflow-hidden bg-[#E9ECE5] text-slate-900">
      <div
        className="pointer-events-none absolute inset-0 z-0"
        aria-hidden="true"
        inert
      >
        <MapComponent onRightClick={ignoreMapClick} />
      </div>
      <div
        className="pointer-events-none absolute inset-0 z-10 bg-[#17251A]/15 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      <div className="relative z-20 flex min-h-0 min-w-0 flex-1 overflow-hidden px-2.5 pt-2.5 pb-[calc(72px+env(safe-area-inset-bottom))] sm:p-6 lg:p-8">
        {authStatus !== "member" ? (
          <section
            aria-labelledby="collection-title"
            className="mx-auto my-auto w-full max-w-[520px] shrink-0 overflow-hidden rounded-xl border border-black/5 bg-white shadow-sm sm:rounded-2xl"
          >
            <header className="grid grid-cols-[40px_minmax(0,1fr)_40px] items-center border-b border-slate-100 px-3 py-2.5 sm:grid-cols-[72px_minmax(0,1fr)_72px] sm:px-6 sm:py-3">
              <Link
                href="/map"
                aria-label="Back to map"
                className="inline-flex h-8 w-fit items-center gap-1.5 rounded-full px-2 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#526E4E]"
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                <span className="hidden sm:inline">back</span>
              </Link>
              <h1
                id="collection-title"
                className="truncate text-center text-base font-semibold tracking-tight text-slate-900 sm:text-lg"
              >
                Collection
              </h1>
              <div aria-hidden="true" />
            </header>
            <div className="px-4 py-5 sm:px-8 sm:py-7">
              {authStatus === "checking" && <ProfileSkeleton />}
              {authStatus === "guest" && <GuestProfileContent />}
            </div>
          </section>
        ) : selectedSpot ? (
          <section
            aria-label="Spotting details"
            className="mx-auto flex h-full min-h-0 w-full max-w-[1040px] flex-1 flex-col overflow-hidden rounded-xl border border-black/5 bg-white shadow-sm sm:rounded-2xl"
          >
            <header className="flex shrink-0 items-center justify-between border-b border-slate-100 px-3 py-2.5 sm:px-6 sm:py-3">
              <button
                type="button"
                aria-label="Back to Collection"
                onClick={() => {
                  setPhotoViewerOpen(false);
                  setSelectedSpotId(null);
                }}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#526E4E] sm:px-3"
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                <span>back</span>
              </button>
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400 sm:text-xs">
                {activeTab === "my" ? "My Spots" : "Saved"}
              </span>
            </header>
            <div
              ref={detailScrollRef}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-4 pb-8 sm:px-8 sm:pt-8 sm:pb-12"
            >
              <div className="mx-auto w-full max-w-[min(30rem,100%)] space-y-8 sm:space-y-10">
                {displayedSpots?.map((spot) => (
                  <CollectionSpotPost
                    key={spot.id}
                    spot={spot}
                    animalPinMap={animalPinMap}
                    onEdit={
                      activeTab === "my" ? (s) => setEditingSpot(s) : undefined
                    }
                    onDelete={
                      activeTab === "my" ? (s) => setDeletingSpot(s) : undefined
                    }
                    onPhotoClick={(_imgUrl, index) => {
                      setPhotoViewerImages(spot.images);
                      setInitialPhotoIndex(index);
                      setPhotoViewerOpen(true);
                    }}
                  />
                ))}
              </div>
            </div>
          </section>
        ) : (
          <section className="mx-auto flex h-full min-h-0 w-full max-w-[1040px] flex-1 flex-col overflow-hidden rounded-xl border border-black/5 bg-white shadow-sm sm:rounded-2xl">
            {/* Clean Underline Tab Bar */}
            <div className="flex shrink-0 items-center justify-center gap-5 border-b border-slate-100 px-3 sm:gap-8 sm:px-6">
              <button
                type="button"
                onClick={() => {
                  setSelectedSpotId(null);
                  setActiveTab("my");
                }}
                className={`relative inline-flex cursor-pointer items-center gap-1.5 py-3 text-xs font-medium transition-colors sm:gap-2 sm:py-3.5 sm:text-sm ${
                  activeTab === "my"
                    ? "text-slate-900"
                    : "text-slate-400 hover:text-slate-600"
                }`}
              >
                <Grid3X3 className="size-3.5 sm:size-4" />
                <span>My Spots</span>
                <span className="text-[11px] tabular-nums text-slate-400 sm:text-xs">
                  {spots ? spots.length : "—"}
                </span>
                {activeTab === "my" && (
                  <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-[#526E4E]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedSpotId(null);
                  setActiveTab("saved");
                }}
                className={`relative inline-flex cursor-pointer items-center gap-1.5 py-3 text-xs font-medium transition-colors sm:gap-2 sm:py-3.5 sm:text-sm ${
                  activeTab === "saved"
                    ? "text-slate-900"
                    : "text-slate-400 hover:text-slate-600"
                }`}
              >
                <Bookmark className="size-3.5 sm:size-4" />
                <span>Saved</span>
                <span className="text-[11px] tabular-nums text-slate-400 sm:text-xs">
                  {savedSpots ? savedSpots.length : "—"}
                </span>
                {activeTab === "saved" && (
                  <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-[#526E4E]" />
                )}
              </button>
            </div>

            <div
              ref={gridScrollRef}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1 sm:p-2"
            >
              <CollectionSpotGrid
                profileSummary={profileSummary}
                spots={displayedSpots}
                collectionError={displayedError}
                onRetry={() => {
                  if (activeTab === "my") {
                    setSpots(null);
                    setCollectionError(null);
                    setCollectionCheck((current) => current + 1);
                  } else {
                    setSavedSpots(null);
                    setSavedError(null);
                    setSavedCheck((current) => current + 1);
                  }
                }}
                onOpenSpot={openSpot}
              />
            </div>
          </section>
        )}
      </div>

      <SpotPhotoViewerModal
        isOpen={photoViewerOpen && photoViewerImages.length > 0}
        onClose={() => setPhotoViewerOpen(false)}
        images={photoViewerImages}
        initialIndex={initialPhotoIndex}
        onIndexChange={setInitialPhotoIndex}
      />

      <SpotModal
        isOpen={editingSpot !== null}
        onClose={(open) => {
          if (!open) setEditingSpot(null);
        }}
        mode="edit"
        initialData={
          editingSpot
            ? {
                id: editingSpot.id,
                title: editingSpot.title,
                description: editingSpot.description,
                date: editingSpot.date
                  ? new Date(editingSpot.date)
                  : new Date(),
                animals: editingSpot.animals ?? [],
                images: editingSpot.images,
              }
            : null
        }
        spotData={
          editingSpot
            ? {
                lat: editingSpot.lat,
                lng: editingSpot.lng,
                address: editingSpot.address ?? "",
              }
            : null
        }
        onSaveSpot={handleUpdateSpot}
      />

      <DeleteSpotDialog
        spot={deletingSpot}
        isDeleting={isDeleting}
        onClose={() => setDeletingSpot(null)}
        onConfirm={handleDeleteSpot}
      />
    </main>
  );
}