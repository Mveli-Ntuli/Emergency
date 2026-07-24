import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Building2, ChefHat, KeyRound, Lock, Mic, ShieldCheck, Sparkles, Utensils } from "lucide-react";
import type { AvaCategory, AvaUser } from "@/lib/ava/auth";
import { CATEGORY_META, HOTEL_BRANDS, type HotelBrand } from "@/lib/ava/directory";

type Step = "category" | "hotel-brand" | "hotel-branch" | "form";

export function CategoryGateway({ onAuth }: { onAuth: (u: Omit<AvaUser, "loggedInAt">) => void }) {
  const [step, setStep] = useState<Step>("category");
  const [category, setCategory] = useState<AvaCategory | null>(null);
  const [brand, setBrand] = useState<HotelBrand | null>(null);
  const [branch, setBranch] = useState<string | null>(null);

  const heroSister = useMemo(() => {
    if (!category) return "Choose your portal to begin — every category unlocks a purpose-built dashboard.";
    return CATEGORY_META[category].sisterText;
  }, [category]);

  function pickCategory(c: AvaCategory) {
    setCategory(c);
    if (c === "hotel") setStep("hotel-brand");
    else setStep("form");
  }

  function back() {
    if (step === "form") {
      if (category === "hotel") setStep("hotel-branch");
      else setStep("category");
      return;
    }
    if (step === "hotel-branch") return setStep("hotel-brand");
    if (step === "hotel-brand") {
      setCategory(null);
      setBrand(null);
      return setStep("category");
    }
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden px-4 py-10 lg:py-14">
      {/* Aurora background */}
      <AuroraBackdrop category={category} />

      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-10 lg:grid-cols-[1.05fr_1fr] lg:items-center">
        {/* HERO */}
        <div className="space-y-7 lg:pr-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs uppercase tracking-[0.2em] text-white/70">
            <Sparkles className="h-3.5 w-3.5 text-[color:var(--cyan-glow)]" /> Zero-Form AVA
          </div>
          <h1 className="text-5xl font-bold leading-[1.02] text-white sm:text-6xl">
            Select. Connect.<br />
            <span className="bg-gradient-to-r from-white via-[color:var(--cyan-glow)] to-white bg-clip-text text-transparent">
              Dispatch.
            </span>
          </h1>
          <p className="max-w-lg text-lg text-white/70">
            The unified digital concierge for hotels, lodges, restaurants, and residential properties.
            Instant live guest-to-staff communication, zero paperwork, fully signed dockets.
          </p>
          <div
            key={category ?? "none"}
            className="max-w-lg animate-[slideup_.35s_ease-out] rounded-2xl border border-[color:var(--cyan-glow)]/25 bg-[color:var(--cyan-glow)]/5 px-4 py-3 text-sm text-white/80"
          >
            <span className="text-[color:var(--cyan-glow)]">▸</span> {heroSister}
          </div>
          <div className="flex flex-wrap gap-2 text-xs text-white/50">
            <span className="glass px-3 py-1.5">🎙️ Voice-first</span>
            <span className="glass px-3 py-1.5">📄 Signed PDFs</span>
            <span className="glass px-3 py-1.5">📡 Live staff channel</span>
          </div>
        </div>

        {/* WIZARD PANEL */}
        <div className="glass-strong relative overflow-hidden p-6 sm:p-8">
          <StepHeader step={step} onBack={back} category={category} brand={brand} branch={branch} />

          <div className="mt-6">
            {step === "category" && <CategoryPicker onPick={pickCategory} />}
            {step === "hotel-brand" && (
              <BrandPicker
                onPick={(b) => {
                  setBrand(b);
                  setStep("hotel-branch");
                }}
              />
            )}
            {step === "hotel-branch" && brand && (
              <BranchPicker
                brand={brand}
                onPick={(b) => {
                  setBranch(b);
                  setStep("form");
                }}
              />
            )}
            {step === "form" && category && (
              <RefForm
                category={category}
                brand={brand?.name}
                branch={branch ?? undefined}
                onSubmit={onAuth}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function AuroraBackdrop({ category }: { category: AvaCategory | null }) {
  const tint =
    category === "restaurant"
      ? "from-amber-500/25 via-rose-500/20 to-fuchsia-500/25"
      : category === "landlord"
      ? "from-emerald-500/25 via-teal-500/20 to-cyan-500/25"
      : "from-[color:var(--indigo-deep)]/40 via-[color:var(--cobalt)]/30 to-[color:var(--violet-soft)]/35";
  return (
    <div className="pointer-events-none absolute inset-0 -z-10">
      <div className={`absolute -top-40 -left-40 h-[520px] w-[520px] rounded-full bg-gradient-to-br ${tint} blur-[120px]`} />
      <div className={`absolute -bottom-40 -right-32 h-[520px] w-[520px] rounded-full bg-gradient-to-br ${tint} blur-[120px]`} />
      <div className="absolute top-1/3 left-1/2 h-[380px] w-[380px] -translate-x-1/2 rounded-full bg-[color:var(--violet-soft)]/20 blur-[110px]" />
    </div>
  );
}

function StepHeader({
  step, onBack, category, brand, branch,
}: {
  step: Step;
  onBack: () => void;
  category: AvaCategory | null;
  brand: HotelBrand | null;
  branch: string | null;
}) {
  const crumbs: string[] = [];
  if (category) crumbs.push(CATEGORY_META[category].label);
  if (brand) crumbs.push(brand.name);
  if (branch) crumbs.push(branch);

  const title =
    step === "category" ? "Choose your portal"
    : step === "hotel-brand" ? "Select a hotel brand"
    : step === "hotel-branch" ? "Select your branch"
    : "Verify your reference";

  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="text-[10px] font-semibold uppercase tracking-[0.28em] text-white/40">Gateway</div>
        <div className="mt-1 text-lg font-semibold text-white">{title}</div>
        {crumbs.length > 0 && (
          <div className="mt-1 flex flex-wrap items-center gap-1 text-xs text-white/50">
            {crumbs.map((c, i) => (
              <span key={c} className="inline-flex items-center gap-1">
                {i > 0 && <span className="text-white/25">›</span>}
                <span>{c}</span>
              </span>
            ))}
          </div>
        )}
      </div>
      {step !== "category" && (
        <button
          onClick={onBack}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white/70 hover:bg-white/10"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </button>
      )}
    </div>
  );
}

function CategoryPicker({ onPick }: { onPick: (c: AvaCategory) => void }) {
  const cards: { key: AvaCategory; icon: React.ComponentType<{ className?: string }>; desc: string }[] = [
    { key: "hotel", icon: Building2, desc: "Guests at Town Lodge, City Lodge & boutique stays" },
    { key: "restaurant", icon: Utensils, desc: "Live table chat with kitchen & waiters" },
    { key: "landlord", icon: KeyRound, desc: "Tenants filing maintenance dockets" },
  ];
  return (
    <div className="grid grid-cols-1 gap-3">
      {cards.map(({ key, icon: Icon, desc }) => (
        <button
          key={key}
          onClick={() => onPick(key)}
          className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-left transition hover:border-[color:var(--cyan-glow)]/50 hover:bg-white/[0.07]"
        >
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[color:var(--cyan-glow)]/10 text-[color:var(--cyan-glow)]">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-base font-semibold text-white">
              <span>{CATEGORY_META[key].emoji}</span> {CATEGORY_META[key].label}
            </div>
            <div className="mt-0.5 text-xs text-white/55">{desc}</div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-white/30 transition group-hover:translate-x-0.5 group-hover:text-[color:var(--cyan-glow)]" />
        </button>
      ))}
    </div>
  );
}

function BrandPicker({ onPick }: { onPick: (b: HotelBrand) => void }) {
  return (
    <div className="grid grid-cols-1 gap-3">
      {HOTEL_BRANDS.map((b) => (
        <button
          key={b.id}
          onClick={() => onPick(b)}
          className="group flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left hover:border-[color:var(--cyan-glow)]/50 hover:bg-white/[0.08]"
        >
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-white">{b.name}</div>
            <div className="truncate text-xs text-white/55">{b.tagline}</div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-white/30 group-hover:text-[color:var(--cyan-glow)]" />
        </button>
      ))}
    </div>
  );
}

function BranchPicker({ brand, onPick }: { brand: HotelBrand; onPick: (b: string) => void }) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {brand.branches.map((b) => (
        <button
          key={b}
          onClick={() => onPick(b)}
          className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left text-sm text-white/85 hover:border-[color:var(--cyan-glow)]/50 hover:bg-white/[0.08]"
        >
          <div className="font-medium">{b}</div>
          <div className="text-[10px] uppercase tracking-widest text-white/40">Tap to select</div>
        </button>
      ))}
    </div>
  );
}

function RefForm({
  category, brand, branch, onSubmit,
}: {
  category: AvaCategory;
  brand?: string;
  branch?: string;
  onSubmit: (u: Omit<AvaUser, "loggedInAt">) => void;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [reference, setReference] = useState("");
  const [complex, setComplex] = useState("");
  const [unit, setUnit] = useState("");
  const [error, setError] = useState<string | null>(null);

  const cfg = {
    hotel: {
      refLabel: "Reception Reference Number",
      refHint: "e.g. ROOM-302 · REF-8842",
      refPlaceholder: "ROOM-302",
      cta: "Unlock Guest Dashboard",
      icon: Building2,
    },
    restaurant: {
      refLabel: "Table / Order Reference",
      refHint: "Ask your waiter — e.g. TBL-14",
      refPlaceholder: "TBL-14",
      cta: "Enter Live Dining",
      icon: ChefHat,
    },
    landlord: {
      refLabel: "Lease Reference Number",
      refHint: "e.g. LEASE-2041",
      refPlaceholder: "LEASE-2041",
      cta: "Open Tenant Portal",
      icon: KeyRound,
    },
  }[category];

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) return setError("Enter your full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Enter a valid email address.");
    if (password.length < 6) return setError("Password must be at least 6 characters.");
    if (reference.trim().length < 3) return setError(`${cfg.refLabel} is required.`);
    if (category === "landlord") {
      if (complex.trim().length < 2) return setError("Enter the property complex name.");
      if (unit.trim().length < 1) return setError("Enter your unit number.");
    }

    const ref = reference.trim().toUpperCase();
    onSubmit({
      category,
      fullName: fullName.trim(),
      email: email.trim(),
      reference: ref,
      brand,
      branch,
      complex: category === "landlord" ? complex.trim() : undefined,
      unit: category === "landlord" ? unit.trim() : undefined,
      tableRef: category === "restaurant" ? ref : undefined,
    });
  }

  const Icon = cfg.icon;

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-[color:var(--cyan-glow)]/10 text-[color:var(--cyan-glow)]">
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0 text-xs text-white/60">
          <div className="text-[10px] uppercase tracking-widest text-white/40">Portal</div>
          <div className="truncate text-white/85">
            {CATEGORY_META[category].label}
            {brand && ` · ${brand}`}
            {branch && ` · ${branch}`}
          </div>
        </div>
      </div>

      <Field label="Full name">
        <input className={inputCls} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Amara Ndlovu" autoComplete="name" />
      </Field>
      <Field label="Email">
        <input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoComplete="email" />
      </Field>
      <Field label="Password">
        <input className={inputCls} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="new-password" />
      </Field>

      {category === "landlord" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr]">
          <Field label="Property complex name">
            <input className={inputCls} value={complex} onChange={(e) => setComplex(e.target.value)} placeholder="Sea Point Manor" />
          </Field>
          <Field label="Unit no.">
            <input className={inputCls} value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="12B" />
          </Field>
        </div>
      )}

      <Field label={cfg.refLabel} hint={cfg.refHint}>
        <input
          className={`${inputCls} uppercase tracking-wider`}
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          placeholder={cfg.refPlaceholder}
        />
      </Field>

      {error && (
        <div className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">{error}</div>
      )}

      <button
        type="submit"
        className="group relative mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-[color:var(--cyan-glow)] px-5 py-3 font-semibold text-black transition hover:brightness-110 cyan-glow"
      >
        {category === "restaurant" ? <Mic className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
        {cfg.cta}
      </button>

      <div className="flex items-center gap-2 pt-1 text-xs text-white/50">
        <ShieldCheck className="h-3.5 w-3.5 text-[color:var(--cyan-glow)]" />
        Session stored locally on this device. Sign out to clear.
      </div>
    </form>
  );
}

const inputCls =
  "w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-white/30 outline-none transition focus:border-[color:var(--cyan-glow)]/60 focus:ring-2 focus:ring-[color:var(--cyan-glow)]/30";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-white/60">{label}</span>
        {hint && <span className="text-[10px] text-white/40">{hint}</span>}
      </div>
      {children}
    </label>
  );
}
