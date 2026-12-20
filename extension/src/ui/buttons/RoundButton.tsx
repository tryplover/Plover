import type { ButtonHTMLAttributes, Ref } from "react";
import { joinClasses } from "@/ui/join-classes";

export type RoundButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  ref?: Ref<HTMLButtonElement>;
};

export function RoundButton({
  className,
  type = "button",
  ...rest
}: RoundButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      className={joinClasses("plover-btn-round", className)}
    />
  );
}
