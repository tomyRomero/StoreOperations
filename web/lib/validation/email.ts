import * as z from "./zod";

export const email = z.string().trim().min(1, "Enter your email").email("Enter an email address").max(256, "Use at most 256 characters");
