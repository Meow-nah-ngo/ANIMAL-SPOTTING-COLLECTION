"use client";

import Link from "next/link";
import { ArrowLeft, ImageOff, Images, User } from "lucide-react";
import type { SpotPinData } from "@/components/MapComponent";
import { SpotGridSkeleton } from "@/components/ui/skeleton";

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

export default function CollectionSpotGrid({
  profileSummary,
  spots,
  collectionError,
  onRetry,
  onOpenSpot,
}: CollectionSpotGridProps) {
  return (
    <section
      aria-labelledby="collection-title"
      className="mx-auto w-full max-w-[920px] rounded-lg bg-white p-6 shadow-md max-[360px]:px-3"
    >
      <header className="relative max-sm:grid max-sm:grid-cols-[44px_minmax(0,1fr)_44px] max-sm:items-center">
        <Link
          href="/map"
          aria-label="Back to map"
          className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#526E4E] max-sm:justify-center sm:mb-5 lg:absolute lg:top-0 lg:left-0 lg:mb-0 lg:text-base"
        >
          <ArrowLeft aria-hidden="true" className="size-5" />
          <span className="hidden sm:inline">back</span>
        </Link>
        <h1
          id="collection-title"
          className="text-center text-[22px] font-bold tracking-tight max-sm:leading-tight sm:text-4xl lg:px-40 lg:text-[24px] lg:leading-tight"
        >
          Collection
        </h1>
        <div className="mx-auto mt-2 h-px w-32 bg-[#DCDCE2] max-sm:col-span-3 sm:mt-5 sm:w-52" />
      </header>

      <div className="mx-auto mt-6 flex w-full max-w-[900px] flex-col gap-6 sm:gap-8">
        <div className="flex w-full items-center justify-center gap-4 rounded-lg p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] max-[360px]:gap-3 max-[360px]:px-3 sm:gap-18 sm:p-8">
          <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#E0ECDD] text-[#526E4E] sm:size-28">
            {profileSummary.avatar ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={profileSummary.avatar}
                alt="Profile photo"
                className="size-full object-cover"
              />
            ) : (
              <User
                className="size-8 sm:size-14"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            )}
          </div>
          <dl className="min-w-0 space-y-2 text-sm text-slate-900 sm:text-lg">
            <div className="grid grid-cols-[4.25rem_minmax(0,1fr)] items-baseline gap-x-4 sm:grid-cols-[5rem_minmax(0,1fr)]">
              <dt className="font-medium">Name</dt>
              <dd className="break-words">{profileSummary.name}</dd>
            </div>
            <div className="grid grid-cols-[4.25rem_minmax(0,1fr)] items-baseline gap-x-4 sm:grid-cols-[5rem_minmax(0,1fr)]">
              <dt className="font-medium">Email</dt>
              <dd className="[overflow-wrap:anywhere]">
                {profileSummary.email}
              </dd>
            </div>
            <div className="grid grid-cols-[4.25rem_minmax(0,1fr)] items-baseline gap-x-4 sm:grid-cols-[5rem_minmax(0,1fr)]">
              <dt className="font-medium">Spotting</dt>
              <dd>{profileSummary.spottingCount}</dd>
            </div>
          </dl>
        </div>

        {collectionError ? (
          <div className="text-center">
            <p role="alert" className="text-sm text-[#AE3C32]">
              {collectionError}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 min-h-11 cursor-pointer rounded-md border border-[#526E4E] px-5 text-sm text-[#526E4E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#526E4E]"
            >
              Try again
            </button>
          </div>
        ) : spots === null ? (
          <SpotGridSkeleton />
        ) : spots.length === 0 ? (
          <p className="text-center text-sm text-slate-600">
            You haven’t added any spots yet.
          </p>
        ) : (
          <ul
            aria-label="Spotting photos"
            className={`grid w-full grid-cols-2 gap-px overflow-hidden rounded-sm ${spots.length >= 3 ? "sm:grid-cols-3" : ""}`}
          >
            {spots.map((spot) => (
              <li key={spot.id} className="overflow-hidden bg-slate-100">
                <button
                  id={`collection-spot-${spot.id}`}
                  type="button"
                  onClick={() => onOpenSpot(spot.id)}
                  className="relative block w-full cursor-pointer hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#526E4E]"
                >
                  {spot.images.length > 0 ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={spot.images[0]}
                      alt={spot.title}
                      loading="lazy"
                      className="block aspect-square w-full object-cover sm:aspect-[4/3]"
                    />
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
                        className="absolute top-1 right-1 rounded p-1 text-white sm:top-2 sm:right-2"
                      >
                        <Images className="size-3 sm:size-4" />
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
    </section>
  );
}
