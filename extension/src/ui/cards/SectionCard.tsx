import type { HTMLAttributes, ReactNode, Ref } from "react";
import { joinClasses } from "@/ui/join-classes";

export type SectionCardProps = Omit<HTMLAttributes<HTMLElement>, "title"> & {
  title?: ReactNode;
  ref?: Ref<HTMLElement>;
};

/** A card that is also a page section: `section.plover-card`, for cards
 * with their own heading that a reader can jump between. */
export function SectionCard({
  title,
  className,
  children,
  ...rest
}: SectionCardProps) {
  return (
    <section {...rest} className={joinClasses("plover-card", className)}>
      {title !== undefined && <h2 className="plover-card-title">{title}</h2>}
      {children}
    </section>
  );
}
