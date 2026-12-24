"use client";

import { useId, useState } from "react";
import { Plus } from "lucide-react";
import { useFieldArray, useFormContext, useFormState, useWatch } from "react-hook-form";
import { ColorInput } from "@/components/admin/ColorInput";
import { MoveButtons, RemoveButton } from "@/components/admin/EntryButtons";
import { FormError } from "@/components/admin/FormError";
import { FormSection } from "@/components/admin/FormSection";
import { ImagePicker, Uploading } from "@/components/admin/ImageUpload";
import { Segments } from "@/components/admin/Segments";
import { ProductStage } from "@/components/products/ProductStage";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { isHexColor } from "@/lib/brand-colors";
import { lookOfFile } from "@/lib/photo-light";
import { cn } from "@/lib/utils";
import { maxPhotos, photoName, type ProductValues } from "./product-form";
import { TextField } from "./TextField";

const tile = "relative grid aspect-square place-items-center overflow-hidden rounded-lg";

// The product's photos in the order the store shows them. One that's picked opens under them, to say what it shows,
// move it or take it out.
export function PhotoFields() {
  const { control, clearErrors, setError } = useFormContext<ProductValues>();
  const { fields, append, move, remove } = useFieldArray({ control, name: "photos" });
  const photos = useWatch({ control, name: "photos" });
  const { errors, submitCount } = useFormState({ control, name: "photos" });
  const invalid = Boolean(errors.photos?.message);
  const [picked, setPicked] = useState<string | null>(null);
  // A refused save opens the first photo with a fault
  const [checked, setChecked] = useState(submitCount);
  if (checked !== submitCount) {
    setChecked(submitCount);
    const faulty = photos.find((_, i) => errors.photos?.[i]);
    if (faulty) setPicked(faulty.imageKey);
  }
  const detailsId = useId();
  const open = photos.findIndex((photo) => photo.imageKey === picked);

  return (
    <FormSection title="Photos">
      <ol className="grid grid-cols-5 gap-2.5 phone:grid-cols-3">
        {photos.slice(0, fields.length).map((photo, i) => (
          <li key={fields[i].id}>
            <button
              type="button"
              aria-expanded={i === open}
              aria-controls={i === open ? detailsId : undefined}
              onClick={() => setPicked(i === open ? null : photo.imageKey)}
              className={cn(tile, "w-full bg-muted transition-shadow hover:ring-1 hover:ring-foreground/30", i === open && "ring-2 ring-accent hover:ring-2 hover:ring-accent")}
            >
              <ProductStage
                imageUrl={photo.imageUrl}
                light={isHexColor(photo.light) ? photo.light : null}
                isCutOut={photo.isCutOut}
                alt={photo.altText}
                sizes="(width < 821px) 30vw, 150px"
                className={cn("size-full [--floor:80%] [--light-gain:1.5]", photo.isCutOut && "p-[7%]")}
              />
              <span className={cn("absolute bottom-1.5 left-1.5 rounded-md bg-[#0e1016] px-2 py-0.5 text-[13px] font-medium text-white", i > 0 && "sr-only")}>
                {photoName(i)}
              </span>
            </button>
          </li>
        ))}
        {fields.length < maxPhotos && (
          <li>
            <ImagePicker
              label="Add a photo: choose image"
              invalid={invalid}
              className={cn(tile, "border border-dashed border-foreground/30 font-medium text-muted-foreground hover:bg-muted hover:text-foreground")}
              onUploaded={async (imageKey, imageUrl, file) => {
                const look = await lookOfFile(file);
                // An upload takes a while, so focus stays where the admin is by now
                append({ imageKey, imageUrl, altText: "", ...look }, { shouldFocus: false });
                setPicked(imageKey);
                clearErrors("photos");
              }}
              onError={(message) => {
                clearErrors("photos");
                setError("photos", { message });
              }}
            >
              {(uploading) => (
                <>
                  <span className="grid justify-items-center gap-1">
                    <Plus className="size-5" aria-hidden />
                    Add
                  </span>
                  {uploading && <Uploading />}
                </>
              )}
            </ImagePicker>
          </li>
        )}
      </ol>
      {photos.map((_, i) => (
        <FormError key={fields[i]?.id ?? i} name={`photos.${i}.imageKey`} />
      ))}
      <FormError name="photos" />
      {open >= 0 ? (
        <PhotoDetails
          key={picked}
          id={detailsId}
          index={open}
          count={fields.length}
          onMove={move}
          onRemove={() => {
            remove(open);
            setPicked(null);
          }}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          Up to {maxPhotos}, JPEG, PNG or WebP.{fields.length > 0 && " Pick one to change it."}
        </p>
      )}
    </FormSection>
  );
}

type DetailsProps = { id: string; index: number; count: number; onMove: (from: number, to: number) => void; onRemove: () => void };

function PhotoDetails({ id, index, count, onMove, onRemove }: DetailsProps) {
  const { control } = useFormContext<ProductValues>();
  const isCutOut = useWatch({ control, name: `photos.${index}.isCutOut` });
  const label = `photo ${index + 1}`;

  return (
    <div id={id} role="group" aria-label={index === 0 ? "The main photo" : `Photo ${index + 1}`} className="grid gap-4 border-t pt-4">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <p className="font-medium">{index === 0 ? "Main photo, the one on its card" : `Photo ${index + 1} of ${count}`}</p>
        <div className="flex">
          <MoveButtons label={label} index={index} count={count} onMove={onMove} />
          <RemoveButton label={label} onRemove={onRemove} />
        </div>
      </div>
      <TextField
        name={`photos.${index}.altText`}
        label={
          <>
            Description<span className="sr-only"> of {label}</span> (optional)
          </>
        }
        description="Read out to people who can't see it."
      />
      <div className="grid items-start gap-4 @xl:grid-cols-2">
        <FormField
          control={control}
          name={`photos.${index}.isCutOut`}
          render={({ field }) => (
            <FormItem>
              <p className="text-sm font-semibold leading-tight" id={`${id}-kind`}>
                Kind
              </p>
              <Segments
                labelledBy={`${id}-kind`}
                value={field.value ? "cut-out" : "photograph"}
                onChange={(kind) => field.onChange(kind === "cut-out")}
                options={[
                  ["cut-out", "Cut-out"],
                  ["photograph", "Photograph"],
                ]}
                className="h-(--field-height)"
              />
            </FormItem>
          )}
        />
        {isCutOut && (
          <FormField
            control={control}
            name={`photos.${index}.light`}
            render={({ field }) => (
              <FormItem>
                <FormLabel>Light</FormLabel>
                <FormControl>
                  <ColorInput {...field} pickerLabel={`Pick a light for ${label}`} fallback="#cccccc" placeholder="No light" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
      </div>
    </div>
  );
}
