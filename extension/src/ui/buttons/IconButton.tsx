import type { ButtonHTMLAttributes, Ref } from "react";
import { joinClasses } from "@/ui/join-classes";

export type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  ref?: Ref<HTMLButtonElement>;
};

export function IconButton({
  label,
  className,
  type = "button",
  ...rest
}: IconButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      className={joinClasses("plover-btn-icon", className)}
    />
  );
}
