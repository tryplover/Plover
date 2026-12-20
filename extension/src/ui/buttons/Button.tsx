import type { ButtonHTMLAttributes, Ref } from "react";
import { joinClasses } from "@/ui/join-classes";

export type ButtonVariant =
  "secondary" | "brand" | "compact" | "danger" | "text" | "add";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant: ButtonVariant;
  ref?: Ref<HTMLButtonElement>;
};

export function Button({
  variant,
  className,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      className={joinClasses(`plover-btn-${variant}`, className)}
    />
  );
}
