import { Header } from "@/components/sections/Header";
import { Hero } from "@/components/sections/Hero";
import { ProfileProvider } from "@/features/profile/ProfileProvider";

export default function Home() {
  return (
    <ProfileProvider>
      <Header />
      <main>
        <Hero />
      </main>
    </ProfileProvider>
  );
}
