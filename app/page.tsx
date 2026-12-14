import { Button } from "@/components/ui/Button";
import { Section } from "@/components/ui/Section";

export default function Home() {
  return (
    <main>
      <Section id="hero">
        <h1 className="font-display text-5xl font-bold text-petrol">Heliora Energia</h1>
        <p className="mt-4 max-w-xl text-lg">Seu telhado produz. Sua conta de luz encolhe.</p>
        <div className="mt-8">
          <Button href="#simulador">Simular minha economia</Button>
        </div>
      </Section>
    </main>
  );
}
