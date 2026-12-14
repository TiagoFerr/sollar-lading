import { Container } from "@/components/ui/Container";

const LINKS = [
  { href: "#solucoes", label: "Soluções" },
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#casos", label: "Casos" },
  { href: "#financiamento", label: "Financiamento" },
];

export function Header() {
  return (
    <header className="absolute inset-x-0 top-0 z-20 py-5">
      <Container>
        <div className="flex items-center justify-between gap-4">
          <a href="#hero" className="flex items-center gap-2.5 font-display text-xl font-bold text-ice">
            <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
              <circle cx="16" cy="16" r="7" fill="#FF7A1A" />
              <path
                d="M16 2v4M16 26v4M2 16h4M26 16h4M6 6l3 3M23 23l3 3M26 6l-3 3M9 23l-3 3"
                stroke="#FF7A1A"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
            Heliora Energia
          </a>
          <nav aria-label="Principal" className="flex items-center gap-7">
            <ul className="m-0 hidden list-none items-center gap-7 p-0 text-[15px] font-medium md:flex">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className="text-ice transition-colors hover:text-sun">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </Container>
    </header>
  );
}
