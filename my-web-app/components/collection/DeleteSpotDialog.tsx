"use client";

import { Loader2, MapPin, Trash2 } from "lucide-react";
import type { SpotPinData } from "@/components/MapComponent";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface DeleteSpotDialogProps {
  spot: SpotPinData | null;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export default function DeleteSpotDialog({
  spot,
  isDeleting,
  onClose,
  onConfirm,
}: DeleteSpotDialogProps) {
  return (
    <Dialog
      open={spot !== null}
      onOpenChange={(open) => {
        if (!open && !isDeleting) onClose();
      }}
    >
      <DialogContent className="w-[calc(100%-2rem)] max-w-[calc(100%-2rem)] gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-sm">
        <div className="flex min-w-0 flex-col items-center px-5 pb-5 pt-7 text-center sm:px-6">
          <div className="mb-4 flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-red-50 ring-8 ring-red-50/60">
            <Trash2 className="h-6 w-6 text-red-500" strokeWidth={2} />
          </div>

          <DialogHeader className="w-full min-w-0 items-center space-y-1.5 text-center sm:text-center">
            <DialogTitle className="text-center text-lg font-semibold">
              Delete this spot?
            </DialogTitle>
            <DialogDescription className="break-words text-center text-sm leading-relaxed text-muted-foreground">
              This will permanently remove the spot along with its photos and
              animal tags. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          {spot && (
            <div className="mt-5 flex w-full min-w-0 items-center gap-3 rounded-xl border bg-muted/40 p-3 text-left">
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-muted">
                {spot.photoUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={spot.photoUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{spot.title}</p>
                <p className="mt-0.5 flex items-start gap-1 text-xs text-muted-foreground">
                  <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
                  <span className="line-clamp-2 break-words">
                    {spot.address}
                  </span>
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-2 border-t bg-muted/20 px-5 py-4 sm:px-6">
          <Button
            variant="outline"
            className="min-w-0 flex-1 rounded-xl"
            onClick={onClose}
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            className="min-w-0 flex-1 rounded-xl"
            onClick={onConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Deleting...
              </>
            ) : (
              "Delete"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
