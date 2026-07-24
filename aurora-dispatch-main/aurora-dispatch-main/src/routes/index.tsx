import { createFileRoute } from "@tanstack/react-router";
import { useAvaAuth } from "@/lib/ava/auth";
import { CategoryGateway } from "@/components/ava/CategoryGateway";
import { Dashboard } from "@/components/ava/Dashboard";
import { DiningCompanion } from "@/components/ava/DiningCompanion";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Zero-Form AVA — Select. Connect. Dispatch." },
      { name: "description", content: "The unified digital concierge for hotels, lodges, restaurants, and residential properties. Live guest-to-staff communication, zero paperwork, signed dockets." },
      { property: "og:title", content: "Zero-Form AVA — Select. Connect. Dispatch." },
      { property: "og:description", content: "Live guest-to-staff communication for hotels, lodges, restaurants, and residential properties." },
    ],
  }),
  component: Index,
});

function Index() {
  const { user, ready, signIn, signOut } = useAvaAuth();
  if (!ready) return <div className="min-h-screen" />;
  if (!user) return <CategoryGateway onAuth={signIn} />;
  if (user.category === "restaurant") return <DiningCompanion user={user} onSignOut={signOut} />;
  return <Dashboard user={user} onSignOut={signOut} />;
}
