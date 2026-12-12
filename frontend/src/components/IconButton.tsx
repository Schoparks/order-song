import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";

type IconButtonProps = ComponentProps<"button"> & {
  label: string;
  item?: string;
  busy?: boolean;
};

export function IconButton({
  label, item, busy = false, children, className = "", disabled, ...props
}: IconButtonProps) {
  return (
    <button
      type="button"
      className={`iconButton ${className}`}
      title={label}
      aria-label={item ? `${label} ${item}` : label}
      aria-busy={busy || undefined}
      disabled={disabled || busy}
      {...props}
    >
      {busy ? <LoaderCircle className="busyIcon" aria-hidden="true" /> : children}
    </button>
  );
}
