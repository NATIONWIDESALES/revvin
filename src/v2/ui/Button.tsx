import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva("r2-btn", {
  variants: {
    variant: { primary: "r2-btn-primary", secondary: "r2-btn-secondary", quiet: "r2-btn-quiet" },
    size: { md: "", sm: "r2-btn-sm" },
    block: { true: "r2-btn-block", false: "" },
  },
  defaultVariants: { variant: "primary", size: "md", block: false },
});

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Render the child (a Link, for example) with the button look. */
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, block, asChild = false, type, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp ref={ref} className={cn(buttonVariants({ variant, size, block }), className)} {...(asChild ? {} : { type: type ?? "button" })} {...props} />;
  },
);
Button.displayName = "Button";
