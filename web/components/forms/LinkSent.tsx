import { FormHeading } from "./FormHeading";

type Props = {
  // Which link, and to whom. It says "if", so it never tells anyone who has an account or an order.
  children: React.ReactNode;
  again: string;
  onAgain: () => void;
};

// In place of a form that emails a link
export function LinkSent({ children, again, onAgain }: Props) {
  return (
    <div role="status" className="grid gap-6">
      <FormHeading title="Check your email">{children}</FormHeading>
      <p className="text-[15px] text-muted-foreground">
        Nothing after a few minutes? Check spam, or{" "}
        <button type="button" onClick={onAgain} className="py-1 font-medium text-foreground underline underline-offset-3">
          {again}
        </button>
        .
      </p>
    </div>
  );
}
