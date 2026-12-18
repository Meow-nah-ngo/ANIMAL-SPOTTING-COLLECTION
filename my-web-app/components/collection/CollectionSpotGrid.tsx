"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ImageOff, Images, User } from "lucide-react";
import type { SpotPinData } from "@/components/MapComponent";
import { Skeleton, SpotGridSkeleton } from "@/components/ui/skeleton";

interface CollectionSpotGridProps {
  profileSummary: {
    avatar: string;
    name: string;
    email: string;
    spottingCount: string;
  };
  spots: SpotPinData[] | null;
  collectionError: string | null;
  onRetry: () => void;
  onOpenSpot: (spotId: string) => void;
}

function SpotThumbnail({ src, alt }: { src: string; alt: string }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="relative aspect-square w-full overflow-hidden sm:aspect-[4/3]">
      {!loaded && (
        <Skeleton className="absolute inset-0 size-full rounded-none" />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        className={`block size-full object-cover transition-opacity duration-300 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

export default function CollectionSpotGrid({
  profileSummary,
  spots,
  collectionError,
  onRetry,
  onOpenSpot,
}: CollectionSpotGridProps) {
  return (
    <div
      aria-labelledby="collection-title"
      className="mx-auto w-full px-4 py-5 sm:px-8 sm:py-6"
    >
      <header className="relative flex items-center justify-between">
        <Link
          href="/map"
          aria-label="Back to map"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#526E4E]"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          <span className="hidden sm:inline">back</span>
        </Link>
        <h1
          id="collection-title"
          className="absolute left-1/2 -translate-x-1/2 text-lg font-semibold tracking-tight text-slate-900 sm:text-xl"
        >
          Collection
        </h1>
        <div className="w-10" aria-hidden="true" />
      </header>

      <div className="mx-auto mt-6 flex w-full max-w-[900px] flex-col gap-6 sm:mt-8 sm:gap-8">
        <div className="flex w-full items-center justify-center gap-6 border-b border-slate-100 pb-6 max-[360px]:gap-4 sm:gap-12 sm:pb-8">
          <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#E0ECDD] text-[#526E4E] ring-1 ring-black/5 sm:size-24">
            {profileSummary.avatar ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={profileSummary.avatar}
                alt="Profile photo"
                className="size-full object-cover"
              />
            ) : (
              <User
                className="size-8 sm:size-11"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            )}
          </div>

          <dl className="min-w-0 space-y-2 text-[13px] sm:space-y-2.5 sm:text-[15px]">
            <div className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-baseline gap-x-3 sm:grid-cols-[5.25rem_minmax(0,1fr)] sm:gap-x-4">
              <dt className="text-xs font-medium text-slate-400 sm:text-sm">
                Name
              </dt>
              <dd className="break-words font-semibold text-slate-900">
                {profileSummary.name}
              </dd>
            </div>
            <div className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-baseline gap-x-3 sm:grid-cols-[5.25rem_minmax(0,1fr)] sm:gap-x-4">
              <dt className="text-xs font-medium text-slate-400 sm:text-sm">
                Email
              </dt>
              <dd className="[overflow-wrap:anywhere] text-slate-700">
                {profileSummary.email}
              </dd>
            </div>
            <div className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-baseline gap-x-3 sm:grid-cols-[5.25rem_minmax(0,1fr)] sm:gap-x-4">
              <dt className="text-xs font-medium text-slate-400 sm:text-sm">
                Spotting
              </dt>
              <dd className="font-semibold tabular-nums text-[#526E4E]">
                {profileSummary.spottingCount}
              </dd>
            </div>
          </dl>
        </div>

        {collectionError ? (
          <div className="py-8 text-center">
            <p role="alert" className="text-sm text-[#AE3C32]">
              {collectionError}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 min-h-10 cursor-pointer rounded-md border border-[#526E4E] px-5 text-sm font-medium text-[#526E4E] hover:bg-[#526E4E]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#526E4E]"
            >
              Try again
            </button>
          </div>
        ) : spots === null ? (
          <SpotGridSkeleton />
        ) : spots.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            No spots found in this collection yet.
          </p>
        ) : (
          <ul
            aria-label="Spotting photos"
            className="grid w-full grid-cols-2 gap-1.5 overflow-hidden rounded-lg sm:grid-cols-3"
          >
            {spots.map((spot) => (
              <li
                key={spot.id}
                className="overflow-hidden rounded-md bg-slate-100"
              >
                <button
                  id={`collection-spot-${spot.id}`}
                  type="button"
                  onClick={() => onOpenSpot(spot.id)}
                  className="relative block w-full cursor-pointer transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#526E4E]"
                >
                  {spot.images.length > 0 ? (
                    <SpotThumbnail src={spot.images[0]} alt={spot.title} />
                  ) : (
                    <span className="grid aspect-square w-full place-items-center text-slate-400 sm:aspect-[4/3]">
                      <ImageOff className="size-8" aria-hidden="true" />
                      <span className="sr-only">
                        {spot.title}: No photos
                      </span>
                    </span>
                  )}
                  {spot.images.length > 1 && (
                    <>
                      <span
                        aria-hidden="true"
                        className="absolute top-2 right-2 rounded-full bg-black/45 p-1 text-white"
                      >
                        <Images className="size-3.5" />
                      </span>
                      <span className="sr-only">Multiple photos</span>
                    </>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}