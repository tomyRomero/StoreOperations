"use client";

import { useState } from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { passwordChecks } from "@/lib/validation/password";
import { passwordStrength } from "@/lib/validation/password-strength";

// A password field with a show/hide toggle inside it. The toggle keeps one name and says whether it's on.
export function PasswordInput({ className, ...props }: Omit<React.ComponentProps<typeof Input>, "type">) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input type={visible ? "text" : "password"} className={cn("pr-14", className)} {...props} />
      <button
        type="button"
        onClick={() => setVisible(!visible)}
        aria-label="Show password"
        aria-pressed={visible}
        className="absolute right-2 top-1/2 grid h-9 w-10 -translate-y-1/2 place-items-center rounded-[10px] text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground"
      >
        {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </button>
    </div>
  );
}

const strengthColors = ["", "bg-destructive", "bg-glow-amber", "bg-glow-green", "bg-success"];

// The strength meter, then the rules ticked off as the password is typed. Personal details (name and
// email) count against a password that contains them.
export function PasswordChecklist({ value, id, personal = [] }: { value: string; id?: string; personal?: string[] }) {
  const checks = passwordChecks(value);
  const strength = passwordStrength(value, personal);

  return (
    <div className="grid gap-2.5">
      <div className="grid gap-1.5">
        <div aria-hidden className="grid grid-cols-4 gap-1.5">
          {[1, 2, 3, 4].map((step) => (
            <span key={step} className={cn("h-[5px] rounded-full transition-colors", step <= strength.score ? strengthColors[strength.score] : "bg-foreground/10")} />
          ))}
        </div>
        {strength.label && (
          <p className="text-sm text-ink-2">
            <span className="font-medium">{strength.label}</span>
            {strength.hint && <span className="text-muted-foreground">. {strength.hint}</span>}
          </p>
        )}
      </div>
      <ul id={id} className="grid gap-2 text-sm sm:grid-cols-2" aria-label="Password requirements">
        {checks.map((check) => (
          <li key={check.label} className={cn("flex items-center gap-2", check.met ? "text-foreground" : "text-muted-foreground")}>
            <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded-full", check.met ? "bg-success-subtle text-success" : "border-[1.5px] border-input")}>
              {check.met && <Check className="size-2.5" strokeWidth={3.5} />}
            </span>
            {check.label}
            <span className="sr-only">{check.met ? " (done)" : " (not yet)"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Says so as soon as the two agree, so nobody has to submit to find out
export function PasswordsMatch({ value, again }: { value: string; again: string }) {
  return (
    <p role="status" className="text-sm text-success empty:hidden">
      {again && again === value && (
        <span className="inline-flex items-center gap-1.5">
          <Check className="size-3.5" strokeWidth={3} aria-hidden />
          Matches
        </span>
      )}
    </p>
  );
}
