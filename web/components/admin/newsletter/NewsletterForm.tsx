"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { useForm } from "react-hook-form";
import { LeaveGuard } from "@/components/admin/LeaveGuard";
import * as z from "@/lib/validation/zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/use-toast";
import { api } from "@/lib/api/browser";
import { failedChange, fieldErrors, problemMessage } from "@/lib/api/problems";
import { plural } from "@/lib/format";

const FormSchema = z.object({
  subject: z.string().trim().min(1, "Enter a subject").max(150, "Use at most 150 characters"),
  body: z.string().trim().min(20, "Write at least 20 characters").max(10_000, "Use at most 10,000 characters"),
});

type Values = z.infer<typeof FormSchema>;

// Writes a plain-text newsletter. The API queues one email per subscriber, each with its own
// unsubscribe link, and a test goes to the signed-in admin only.
export function NewsletterForm({ subscriberCount }: { subscriberCount: number }) {
  const [sending, setSending] = useState<"test" | "all" | null>(null);
  const [confirming, setConfirming] = useState(false);

  const form = useForm<Values>({
    resolver: zodResolver(FormSchema),
    defaultValues: { subject: "", body: "" },
  });

  const send = async (test: boolean) => {
    const values = form.getValues();
    setSending(test ? "test" : "all");
    const { data, error } = test
      ? await api.POST("/api/admin/newsletter/send-test", { body: values })
      : await api.POST("/api/admin/newsletter/send", { body: values });
    setSending(null);

    if (!data) {
      const errors = Object.entries(fieldErrors(error)).filter(([field]) => field in values);
      errors.forEach(([field, message], index) => form.setError(field as keyof Values, { message }, { shouldFocus: index === 0 }));
      toast(test
        ? { variant: "destructive", title: "Couldn't send the test", description: problemMessage(error) }
        : failedChange("Couldn't send the newsletter", error, "It may have gone out. You can send it again: nobody gets the same newsletter twice."));
      return;
    }

    if (test) {
      toast({ variant: "success", title: "Test sent to your email" });
      return;
    }
    toast({ variant: "success", title: "Newsletter on its way", description: `Queued for ${plural(data.recipients, "subscriber")}.` });
    form.reset();
  };

  return (
    <>
      <Form {...form}>
        <form method="post" className="grid gap-5" onSubmit={form.handleSubmit(() => setConfirming(true))} noValidate>
          <FormField
            control={form.control}
            name="subject"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Subject</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="body"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Message</FormLabel>
                <FormControl>
                  <Textarea rows={10} {...field} />
                </FormControl>
                <FormDescription>Plain text. Blank lines start new paragraphs, and every email ends with a link to unsubscribe.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="flex flex-wrap gap-2 phone:grid">
            <Button type="submit" variant="action" loading={sending === "all"} aria-disabled={sending !== null || subscriberCount === 0}>
              <Send aria-hidden />
              Send to {plural(subscriberCount, "subscriber")}
            </Button>
            <Button type="button" variant="outline" loading={sending === "test"} aria-disabled={sending !== null} onClick={form.handleSubmit(() => send(true))}>
              Send me a test
            </Button>
          </div>
        </form>
      </Form>

      <LeaveGuard when={form.formState.isDirty} />
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send this newsletter to {plural(subscriberCount, "subscriber")}?</AlertDialogTitle>
            <AlertDialogDescription>Emails can&apos;t be called back once they&apos;re sent. Send yourself a test first if you haven&apos;t.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Not yet</AlertDialogCancel>
            <AlertDialogAction onClick={() => void send(false)}>Send newsletter</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
