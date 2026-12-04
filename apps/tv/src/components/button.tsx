import type {ReactElement} from "react";
import {cva, type VariantProps} from "class-variance-authority";
import {cn} from "../utils/cn";
import {FocusButton} from "./focusable";

// One look for every action button: same height, corner radius, weight and
// icon-to-label spacing. Primary is the single main action on a screen.
export const buttonVariants = cva(
  "flex items-center justify-center rounded-lg font-semibold",
  {
    variants: {
      variant: {
        primary: "tv-ring-gap bg-white text-black",
        secondary: "bg-white/15 text-white",
      },
      size: {
        md: "h-14 px-7 text-xl",
        sm: "h-12 px-5 text-lg",
      },
      // For plain <button>s driven by a key handler instead of spatial navigation (dialogs).
      ring: {
        true: "outline-none focus:ring-4 focus:ring-[#1a98ff]",
        false: "",
      },
    },
    defaultVariants: {variant: "secondary", size: "md", ring: false},
  },
);

const iconVariants = cva(
  "flex shrink-0 items-center justify-center [&>svg]:size-full",
  {
    variants: {
      size: {md: "mr-3 size-6", sm: "mr-2.5 size-5"},
    },
    defaultVariants: {size: "md"},
  },
);

type Props = Omit<React.ComponentProps<typeof FocusButton>, "plain"> & {
  icon?: ReactElement; // any icon from ./icons; sized and spaced here
} & Omit<VariantProps<typeof buttonVariants>, "ring">;

export default function ActionButton({
  icon,
  variant,
  size,
  className,
  children,
  ...props
}: Props) {
  return (
    <FocusButton
      className={cn(buttonVariants({variant, size}), className)}
      {...props}>
      {icon && <span className={iconVariants({size})}>{icon}</span>}
      {children}
    </FocusButton>
  );
}
