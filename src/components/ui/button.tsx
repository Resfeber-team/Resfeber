import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl text-[15px] font-semibold tracking-tight transition-[transform,background-color,box-shadow,opacity] duration-150 ease-spring focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 disabled:pointer-events-none disabled:opacity-40 active:scale-[0.97] [&_svg]:size-[18px] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-white shadow-[0_6px_16px_-6px_rgba(79,70,229,0.55)] hover:bg-primary/90",
        brand: "bg-brand text-white shadow-[0_8px_20px_-8px_rgba(59,130,246,0.6)]",
        secondary: "bg-ink text-white hover:bg-ink/90",
        soft: "bg-primary/[0.08] text-primary hover:bg-primary/[0.12]",
        outline: "border border-border bg-white text-ink shadow-[0_1px_2px_rgba(15,18,34,0.04)] hover:bg-fill",
        ghost: "text-ink hover:bg-fill",
        danger: "bg-danger text-white hover:bg-danger/90",
        "danger-soft": "bg-danger/10 text-danger hover:bg-danger/15",
        link: "h-auto px-0 text-primary underline-offset-4 hover:underline",
        glass: "glass text-ink shadow-float ring-1 ring-black/5",
      },
      size: {
        default: "h-12 px-5",
        sm: "h-9 rounded-lg px-3 text-[13px] [&_svg]:size-4",
        lg: "h-14 rounded-2xl px-6 text-base",
        icon: "h-11 w-11",
        "icon-sm": "h-9 w-9 rounded-lg [&_svg]:size-[18px]",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
});
Button.displayName = "Button";

export { Button, buttonVariants };
