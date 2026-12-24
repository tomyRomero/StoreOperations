import { cn } from "@/lib/utils";
import { Panel } from "./Panel";

type Props = {
  title: string;
  aside?: React.ReactNode;
  className?: string;
  // How its fields are laid out
  fieldsClassName?: string;
  children: React.ReactNode;
};

// A part of a form as a panel of its own. It can take focus for focusSection.
export function FormSection({ title, aside, className, fieldsClassName, children }: Props) {
  return (
    <Panel title={title} aside={aside} className={className}>
      <div data-form-section role="group" aria-label={title} tabIndex={-1} className={cn("grid gap-4.5 px-5 pb-5 pt-1 outline-none phone:px-4", fieldsClassName)}>
        {children}
      </div>
    </Panel>
  );
}
