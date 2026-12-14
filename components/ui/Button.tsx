import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "ghost";

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> & {
  variant?: Variant;
  href?: string;
};

const base =
  "inline-flex min-h-12 items-center justify-center rounded-full px-7 py-3 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petrol disabled:cursor-not-allowed disabled:opacity-60";

const variants: Record<Variant, string> = {
  primary: "bg-sun text-ink hover:brightness-95 active:brightness-90",
  ghost: "border-2 border-petrol text-petrol hover:bg-petrol hover:text-ice active:bg-petrol active:text-ice",
};

export function Button({ variant = "primary", href, children, ...rest }: ButtonProps) {
  const classes = `${base} ${variants[variant]}`;
  if (href) {
    return (
      <a href={href} className={classes}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" className={classes} {...rest}>
      {children}
    </button>
  );
}
