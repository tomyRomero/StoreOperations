import type { Metadata } from "next";
import { ChangePasswordForm } from "@/components/forms/ChangePasswordForm";

export const metadata: Metadata = { title: "Password" };

export default function PasswordPage() {
  return (
    <div className="grid max-w-115 gap-6">
      <div className="grid gap-3">
        <h1 className="text-h1">Password</h1>
        <p className="text-[17px] text-muted-foreground">Changing it signs you out everywhere else.</p>
      </div>
      <ChangePasswordForm />
    </div>
  );
}
