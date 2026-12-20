import type { HTMLAttributes, ReactNode, Ref } from "react";
import { joinClasses } from "@/ui/join-classes";

export type CardProps = Omit<HTMLAttributes<HTMLDivElement>, "title"> & {
  title?: ReactNode;
  ref?: Ref<HTMLDivElement>;
};

export function Card({ title, className, children, ...rest }: CardProps) {
  return (
    <div {...rest} className={joinClasses("plover-card", className)}>
      {title !== undefined && <h2 className="plover-card-title">{title}</h2>}
      {children}
    </div>
  );
}
