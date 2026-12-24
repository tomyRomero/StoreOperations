"use client";

import { useEffect, useId, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { ImagePlus, LoaderCircle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { api } from "@/lib/api/browser";
import { fieldErrors, problemMessage } from "@/lib/api/problems";
import { cn } from "@/lib/utils";

const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
const maxBytes = 5 * 1024 * 1024;

let running = 0;
const listeners = new Set<() => void>();

function count(change: number) {
  running += change;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Whether an image is still on its way, so not in the form yet
export const useUploading = () => useSyncExternalStore(subscribe, () => running > 0, () => false);

type PickerProps = {
  // What the image is for, read out with the button's words: "Logo: replace image"
  label: string;
  // Still says it's busy until this is done with the new image
  onUploaded: (key: string, url: string, file: File) => void | Promise<void>;
  onError: (message: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  children: (uploading: boolean) => React.ReactNode;
};

// A real file input, shown as whatever is in it. It uploads as soon as a file is chosen; the form then saves the key
// the API returns.
export function ImagePicker({ label, onUploaded, onError, disabled, invalid, className, children }: PickerProps) {
  const [uploading, setUploading] = useState(false);
  const inputId = useId();
  useEffect(() => {
    if (!uploading) return;
    count(1);
    return () => count(-1);
  }, [uploading]);

  const upload = async (file: File) => {
    // The API checks both too; checking here first gives a clear message without sending 5 MB for nothing
    if (!allowedTypes.includes(file.type)) return onError("Use a JPEG, PNG or WebP image.");
    if (file.size > maxBytes) return onError("Images can be up to 5 MB.");

    setUploading(true);
    const { data, error } = await api.POST("/api/admin/images", {
      body: {},
      bodySerializer: () => {
        const form = new FormData();
        form.append("file", file);
        return form;
      },
    });
    if (data) await onUploaded(data.key, data.url, file);
    else onError(fieldErrors(error).file ?? problemMessage(error));
    setUploading(false);
  };

  return (
    <>
      {/* Not disabled while it uploads: that would take the focus from it */}
      <input
        id={inputId}
        type="file"
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-busy={uploading || undefined}
        accept={allowedTypes.join(",")}
        disabled={disabled}
        className="peer sr-only"
        onClick={(event) => uploading && event.preventDefault()}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
          event.target.value = "";
        }}
      />
      <label
        htmlFor={inputId}
        className={cn(
          "cursor-pointer peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-ring peer-disabled:cursor-not-allowed peer-disabled:opacity-60",
          className
        )}
      >
        {children(uploading)}
      </label>
    </>
  );
}

export function Uploading() {
  return (
    <span className="absolute inset-0 grid place-items-center bg-card/70">
      <LoaderCircle className="size-6 animate-spin" aria-hidden />
      <span className="sr-only">Uploading</span>
    </span>
  );
}

type Props = Pick<PickerProps, "onUploaded" | "onError" | "invalid"> & {
  // The image chosen so far, if any
  imageUrl: string | null;
  label: string;
  help?: string;
  // Stands in the frame while there's no image
  empty?: React.ReactNode;
  // The picture's size and shape
  frameClassName?: string;
  // Beside the button, such as one that takes the image away
  children?: React.ReactNode;
  className?: string;
};

// A picture, and the button that chooses it
export function ImageUpload({ imageUrl, label, help = "JPEG, PNG or WebP, up to 5 MB", empty = <ImagePlus className="size-6 text-muted-foreground" aria-hidden />, frameClassName = "size-24", className, children, ...picker }: Props) {
  return (
    <div className={cn("flex items-center gap-4", className)}>
      <div className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-lg border bg-muted", frameClassName)}>
        {imageUrl ? <Image src={imageUrl} alt="" fill sizes="336px" className="object-contain" /> : empty}
      </div>
      <div className="grid min-w-0 gap-1.5">
        <span className="text-sm font-semibold">{label}</span>
        <div className="flex flex-wrap items-center gap-2">
          <ImagePicker
            {...picker}
            label={`${label}: ${imageUrl ? "replace image" : "choose image"}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-fit")}
          >
            {(uploading) => (uploading ? "Uploading…" : imageUrl ? "Replace image" : "Choose image")}
          </ImagePicker>
          {children}
        </div>
        <p className="text-sm text-muted-foreground">{help}</p>
      </div>
    </div>
  );
}
