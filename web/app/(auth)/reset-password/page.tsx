import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/forms/ResetPasswordForm";

// The address holds a one-time token, so it is never sent on to another site as the referrer
export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };

export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}
