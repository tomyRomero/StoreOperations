import { isHexColor } from "../brand-colors";
import * as z from "./zod";

// The kinds of fields that more than one of the console's forms has

export const text = (max: number) => z.string().trim().max(max, `Use at most ${max.toLocaleString("en-US")} characters`);

export const wrongColor = "Use a color such as #5B3FD9";
export const color = z.string().refine((value) => value === "" || isHexColor(value), wrongColor);

// An image as the API saves it and as the page shows it, or none
export const image = z.object({ key: z.string(), url: z.string() }).nullable();
