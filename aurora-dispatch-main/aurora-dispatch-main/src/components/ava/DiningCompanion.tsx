import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChefHat, Receipt, Bell, Utensils, AlertTriangle, Send, LogOut, Menu, Wifi,
  CheckCircle2, Clock, X, Sparkles, Volume2, VolumeX, Droplets, Beer, Plus, Minus, ShoppingBag,
} from "lucide-react";
import type { AvaUser } from "@/lib/ava/auth";
import { MicRecorder } from "@/components/ava/MicRecorder";

type QuickAction = {
  id: "water" | "drinks" | "bill" | "waiter" | "kitchen" | "dietary";
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  channel: "waiter" | "kitchen" | "bar";
  template: string;
};

const QUICK_ACTIONS: QuickAction[] = [
  { id: "water", label: "💧 Water Refill", icon: Droplets, channel: "waiter", template: "Guest requests a water refill." },
  { id: "drinks", label: "🍺 +1 Round of Drinks", icon: Beer, channel: "bar", template: "Guest requests another round of drinks — waiter to confirm selection." },
  { id: "waiter", label: "🛎️ Call Waiter", icon: Bell, channel: "waiter", template: "Guest is calling a waiter to the table." },
  { id: "bill", label: "📜 Ask for Bill", icon: Receipt, channel: "waiter", template: "Guest requests the bill." },
  { id: "kitchen", label: "🍳 Kitchen Note", icon: Utensils, channel: "kitchen", template: "Guest has an additional note for the kitchen." },
  { id: "dietary", label: "⚠️ Allergy / Dietary Alert", icon: AlertTriangle, channel: "kitchen", template: "Guest has a dietary alert or allergy note — priority handling." },
];

type MenuItem = { id: string; name: string; price: number; category: "Drinks" | "Starters" | "Mains" | "Desserts"; aliases: string[] };

const MENU: MenuItem[] = [
  { id: "sparkling", name: "Sparkling Water", price: 35, category: "Drinks", aliases: ["sparkling water", "sparkling", "soda water"] },
  { id: "still", name: "Still Water", price: 30, category: "Drinks", aliases: ["still water", "still"] },
  { id: "cappuccino", name: "Cappuccino", price: 42, category: "Drinks", aliases: ["cappuccino", "coffee"] },
  { id: "craft-lager", name: "Craft Lager", price: 65, category: "Drinks", aliases: ["lager", "beer", "craft lager"] },
  { id: "calamari", name: "Grilled Calamari", price: 145, category: "Starters", aliases: ["calamari", "squid"] },
  { id: "burrata", name: "Heirloom Burrata", price: 165, category: "Starters", aliases: ["burrata"] },
  { id: "ribeye", name: "Ribeye Steak (300g)", price: 385, category: "Mains", aliases: ["ribeye", "steak", "rib eye"] },
  { id: "linefish", name: "Cape Line Fish", price: 285, category: "Mains", aliases: ["line fish", "linefish", "fish"] },
  { id: "risotto", name: "Wild Mushroom Risotto", price: 215, category: "Mains", aliases: ["risotto", "mushroom risotto"] },
  { id: "malva", name: "Malva Pudding", price: 95, category: "Desserts", aliases: ["malva", "malva pudding", "pudding"] },
];

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};

type CartLine = { itemId: string; qty: number };

type TicketStatus = "queued" | "acknowledged" | "in-progress" | "resolved";

type Ticket = {
  id: string;
  createdAt: number;
  channel: "waiter" | "kitchen" | "bar";
  title: string;
  body: string;
  status: TicketStatus;
  responses: { at: number; from: string; text: string }[];
};

const TICKETS_KEY = (ref: string) => `ava.dining.tickets.v1.${ref.toUpperCase()}`;

/** Parse phrases like "add 2 sparkling waters and a ribeye" into cart lines. */
function parseVoiceToCart(text: string): CartLine[] {
  const t = text.toLowerCase();
  const lines: Record<string, number> = {};
  for (const item of MENU) {
    for (const alias of item.aliases) {
      const re = new RegExp(`(?:(\\d+)|\\b(a|an|one|two|three|four|five|six|seven|eight|nine|ten)\\b)\\s+${alias}s?\\b`, "g");
      let m: RegExpExecArray | null;
      while ((m = re.exec(t)) !== null) {
        const qty = m[1] ? parseInt(m[1], 10) : NUMBER_WORDS[m[2]] ?? 1;
        lines[item.id] = (lines[item.id] ?? 0) + qty;
      }
      // bare mention with no number → 1
      if (!lines[item.id]) {
        const bare = new RegExp(`\\b${alias}s?\\b`).test(t);
        if (bare) lines[item.id] = 1;
      }
    }
  }
  return Object.entries(lines).map(([itemId, qty]) => ({ itemId, qty }));
}

export function DiningCompanion({ user, onSignOut }: { user: AvaUser; onSignOut: () => void }) {
  const [tickets, setTickets] = useState<Ticket[]>(() => loadTickets(user.reference));
  const [draft, setDraft] = useState("");
  const [recording, setRecording] = useState(false);
  const [connected] = useState(true);
  const [voiceOn, setVoiceOn] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tableInput, setTableInput] = useState(user.tableRef ?? user.reference ?? "");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [menuFilter, setMenuFilter] = useState<"All" | MenuItem["category"]>("All");
  const [tableWarning, setTableWarning] = useState(false);
  const warnTimer = useRef<number | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => saveTickets(user.reference, tickets), [user.reference, tickets]);
  useEffect(() => {
    const el = feedRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [tickets]);

  function pulseTableWarning() {
    setTableWarning(true);
    if (warnTimer.current) window.clearTimeout(warnTimer.current);
    warnTimer.current = window.setTimeout(() => setTableWarning(false), 3800);
  }

  function requireTable(): string | null {
    const t = tableInput.trim();
    if (!t) { pulseTableWarning(); return null; }
    return t;
  }

  function speak(text: string) {
    if (!voiceOn) return;
    try {
      const s = window.speechSynthesis;
      if (!s) return;
      s.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1; u.pitch = 1; u.volume = 0.9;
      s.speak(u);
    } catch {}
  }

  function fileTicket(t: Omit<Ticket, "id" | "createdAt" | "status" | "responses">) {
    const ticket: Ticket = {
      ...t,
      id: `T-${Date.now().toString(36).toUpperCase()}`,
      createdAt: Date.now(),
      status: "queued",
      responses: [],
    };
    setTickets((prev) => [ticket, ...prev]);
    speak(`Sent to ${ticket.channel}. Ticket ${ticket.id}.`);
    simulateStaffFlow(ticket.id, ticket.channel, setTickets);
  }

  function handleQuick(a: QuickAction) {
    const table = requireTable();
    if (!table) return;
    fileTicket({
      channel: a.channel,
      title: a.label,
      body: `${a.template} — Table ${table}.`,
    });
  }

  function addToCart(itemId: string, delta = 1) {
    setCart((prev) => {
      const existing = prev.find((l) => l.itemId === itemId);
      if (!existing) return delta > 0 ? [...prev, { itemId, qty: delta }] : prev;
      const nextQty = existing.qty + delta;
      if (nextQty <= 0) return prev.filter((l) => l.itemId !== itemId);
      return prev.map((l) => (l.itemId === itemId ? { ...l, qty: nextQty } : l));
    });
  }

  function submitCart() {
    if (cart.length === 0) return;
    const table = requireTable();
    if (!table) return;
    const body = cart
      .map((l) => {
        const item = MENU.find((m) => m.id === l.itemId)!;
        return `${l.qty}× ${item.name} (R${item.price * l.qty})`;
      })
      .join(", ");
    const total = cart.reduce((s, l) => s + (MENU.find((m) => m.id === l.itemId)?.price ?? 0) * l.qty, 0);
    fileTicket({
      channel: "kitchen",
      title: `New order · R${total}`,
      body: `Table ${table} — ${body}.`,
    });
    setCart([]);
  }

  function submitDraft() {
    const text = draft.trim();
    if (!text) return;
    const table = requireTable();
    if (!table) return;

    // Voice-to-cart: if the phrase mentions menu items, drop them into the cart
    // instead of firing a raw waiter ticket.
    const parsed = parseVoiceToCart(text);
    if (parsed.length > 0) {
      setCart((prev) => {
        const map = new Map(prev.map((l) => [l.itemId, l.qty]));
        for (const l of parsed) map.set(l.itemId, (map.get(l.itemId) ?? 0) + l.qty);
        return Array.from(map, ([itemId, qty]) => ({ itemId, qty }));
      });
      speak(`Added ${parsed.length} item${parsed.length > 1 ? "s" : ""} to your order. Review and confirm.`);
      setDraft("");
      return;
    }

    const kitchenWords = /(kitchen|order|meal|allergy|allergic|gluten|vegan|vegetarian|extra|dessert|starter|main)/i;
    const channel: "waiter" | "kitchen" = kitchenWords.test(text) ? "kitchen" : "waiter";
    const billish = /(bill|check|pay)/i.test(text);
    fileTicket({
      channel: billish ? "waiter" : channel,
      title: billish ? "Bill request" : channel === "kitchen" ? "Kitchen note" : "Waiter request",
      body: `Table ${table} — ${text}`,
    });
    setDraft("");
  }

  function handleChunk(chunk: string) {
    setDraft((d) => (d + chunk).slice(-500));
  }

  const filteredMenu = useMemo(
    () => (menuFilter === "All" ? MENU : MENU.filter((m) => m.category === menuFilter)),
    [menuFilter],
  );
  const cartTotal = useMemo(
    () => cart.reduce((s, l) => s + (MENU.find((m) => m.id === l.itemId)?.price ?? 0) * l.qty, 0),
    [cart],
  );

  const activeCount = tickets.filter((t) => t.status !== "resolved").length;

  return (
    <div className="flex min-h-screen w-full">
      {/* Desktop side panel */}
      <aside className="hidden lg:flex sticky top-0 h-screen w-[280px] shrink-0 flex-col justify-between border-r border-white/10 bg-black/40 p-6 backdrop-blur-xl">
        <div className="space-y-8">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-[color:var(--cyan-glow)]/15 text-[color:var(--cyan-glow)]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-white">Zero-Form AVA</div>
              <div className="text-[10px] uppercase tracking-widest text-white/40">Live Dining</div>
            </div>
          </div>
          <SessionCard user={user} activeCount={activeCount} />
          <ConnectionCard connected={connected} tableRef={user.tableRef ?? user.reference} />
        </div>
        <button
          onClick={onSignOut}
          className="flex items-center justify-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-3 text-sm font-medium text-red-200 hover:bg-red-500/20"
        >
          <LogOut className="h-4 w-4" /> End dining session
        </button>
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute left-0 top-0 flex h-full w-[85%] max-w-[320px] flex-col justify-between border-r border-white/10 bg-[#0b0a1f]/95 p-6">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold text-white">Session</div>
                <button onClick={() => setDrawerOpen(false)} className="text-white/60"><X className="h-5 w-5" /></button>
              </div>
              <SessionCard user={user} activeCount={activeCount} />
              <ConnectionCard connected={connected} tableRef={user.tableRef ?? user.reference} />
            </div>
            <button
              onClick={onSignOut}
              className="flex items-center justify-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-3 text-sm font-medium text-red-200"
            >
              <LogOut className="h-4 w-4" /> End dining session
            </button>
          </aside>
        </div>
      )}

      <main className="min-w-0 flex-1 pb-28 lg:pb-8">
        {/* Mobile bar */}
        <div className="flex items-center justify-between border-b border-white/10 bg-black/40 px-4 py-3 backdrop-blur-xl lg:hidden">
          <button
            onClick={() => setDrawerOpen(true)}
            className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/80"
            aria-label="Open menu"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="text-sm font-semibold text-white">Table {user.tableRef ?? user.reference}</div>
          <button
            onClick={() => setVoiceOn((v) => !v)}
            className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/80"
          >
            {voiceOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>

        <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[1.1fr_1fr] lg:gap-8 lg:px-6 lg:py-8">
          {/* LEFT — Compose */}
          <section className="space-y-6 min-w-0">
            <header className="min-w-0">
              <div className="text-xs uppercase tracking-[0.25em] text-white/50">Live Dining Companion</div>
              <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
                Hi {user.fullName.split(" ")[0]}, you're seated at
                <span className="ml-2 rounded-lg bg-[color:var(--cyan-glow)]/15 px-2 py-0.5 text-[color:var(--cyan-glow)]">
                  {user.tableRef ?? user.reference}
                </span>
              </h1>
              <p className="mt-1 text-sm text-white/60">
                Tap a quick action, or speak/type a request — it routes straight to the kitchen or waiter station.
              </p>
            </header>

            {/* Table reference — silent pulse if missing when submitting */}
            <div
              className={`rounded-2xl border p-4 transition ${
                tableWarning
                  ? "animate-pulse border-red-500/70 bg-red-500/10 shadow-[0_0_25px_-4px_rgba(239,68,68,0.7)]"
                  : "border-white/10 bg-white/[0.04]"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <label className="min-w-0 flex-1">
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-white/50">
                    Table / Order reference {tableWarning && <span className="text-red-300">— required</span>}
                  </div>
                  <input
                    value={tableInput}
                    onChange={(e) => { setTableInput(e.target.value); if (e.target.value.trim()) setTableWarning(false); }}
                    placeholder="TBL-14"
                    className="mt-1 w-full bg-transparent text-lg font-mono uppercase tracking-wider text-white outline-none placeholder:text-white/25"
                  />
                </label>
                {tableWarning && (
                  <div className="shrink-0 rounded-lg border border-red-400/50 bg-red-500/10 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-red-200">
                    Table reference required
                  </div>
                )}
              </div>
            </div>


            {/* Quick actions */}
            <div className="grid grid-cols-2 gap-3">
              {QUICK_ACTIONS.map((a) => {
                const Icon = a.icon;
                return (
                  <button
                    key={a.id}
                    onClick={() => handleQuick(a)}
                    className="group flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-left transition hover:border-[color:var(--cyan-glow)]/50 hover:bg-white/[0.08]"
                  >
                    <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${
                      a.channel === "kitchen" ? "bg-amber-500/15 text-amber-300" : "bg-[color:var(--cyan-glow)]/10 text-[color:var(--cyan-glow)]"
                    }`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-white">{a.label}</div>
                      <div className="text-[10px] uppercase tracking-widest text-white/40">→ {a.channel}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Digital menu + voice-to-cart */}
            <div className="glass-strong p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs uppercase tracking-[0.25em] text-white/50">Digital menu</div>
                  <div className="text-[11px] text-white/50">Tap +, or say “add 2 sparkling waters and a ribeye”.</div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {(["All", "Drinks", "Starters", "Mains", "Desserts"] as const).map((c) => (
                    <button
                      key={c}
                      onClick={() => setMenuFilter(c)}
                      className={`rounded-full border px-2.5 py-1 text-[10px] uppercase tracking-widest transition ${
                        menuFilter === c
                          ? "border-[color:var(--cyan-glow)]/60 bg-[color:var(--cyan-glow)]/10 text-[color:var(--cyan-glow)]"
                          : "border-white/10 bg-white/5 text-white/60 hover:text-white"
                      }`}
                    >{c}</button>
                  ))}
                </div>
              </div>

              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {filteredMenu.map((item) => {
                  const line = cart.find((l) => l.itemId === item.id);
                  return (
                    <li key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 px-3 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-white">{item.name}</div>
                        <div className="text-[10px] uppercase tracking-widest text-white/40">{item.category} · R{item.price}</div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {line && (
                          <>
                            <button onClick={() => addToCart(item.id, -1)} className="grid h-7 w-7 place-items-center rounded-md border border-white/10 bg-white/5 text-white/70 hover:bg-white/10" aria-label={`Remove one ${item.name}`}><Minus className="h-3 w-3" /></button>
                            <span className="min-w-[1.5rem] text-center text-sm font-mono text-white">{line.qty}</span>
                          </>
                        )}
                        <button onClick={() => addToCart(item.id, 1)} className="grid h-7 w-7 place-items-center rounded-md border border-[color:var(--cyan-glow)]/40 bg-[color:var(--cyan-glow)]/10 text-[color:var(--cyan-glow)] hover:bg-[color:var(--cyan-glow)]/20" aria-label={`Add one ${item.name}`}><Plus className="h-3 w-3" /></button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {cart.length > 0 && (
                <div className="rounded-xl border border-[color:var(--cyan-glow)]/30 bg-[color:var(--cyan-glow)]/[0.06] p-3">
                  <div className="flex items-center justify-between text-xs">
                    <div className="inline-flex items-center gap-2 text-white/80">
                      <ShoppingBag className="h-4 w-4 text-[color:var(--cyan-glow)]" />
                      <span>{cart.reduce((s, l) => s + l.qty, 0)} item{cart.length > 1 ? "s" : ""} in cart</span>
                    </div>
                    <div className="font-mono text-white">R{cartTotal}</div>
                  </div>
                  <button
                    onClick={submitCart}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[color:var(--cyan-glow)] px-3 py-2 text-sm font-semibold text-black hover:brightness-110"
                  >
                    <Send className="h-4 w-4" /> Send order to kitchen
                  </button>
                </div>
              )}
            </div>


            {/* Voice + text compose */}
            <div className="glass-strong p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-xs uppercase tracking-[0.25em] text-white/50">Custom request</div>
                <button
                  onClick={() => setVoiceOn((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] text-white/60"
                >
                  {voiceOn ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
                  Voice replies {voiceOn ? "on" : "off"}
                </button>
              </div>

              <MicRecorder
                isRecording={recording}
                onToggle={() => setRecording((r) => !r)}
                onTranscriptChunk={handleChunk}
                sectorHint="restaurant"
              />

              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="e.g. Could we get sparkling water and the bill for Table 14?"
                rows={3}
                className="w-full resize-none rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-white/30 outline-none focus:border-[color:var(--cyan-glow)]/60"
              />

              <button
                onClick={submitDraft}
                disabled={!draft.trim()}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[color:var(--cyan-glow)] px-4 py-3 text-sm font-semibold text-black disabled:opacity-40"
              >
                <Send className="h-4 w-4" /> Send to staff
              </button>
            </div>
          </section>

          {/* RIGHT — Live feed + dockets */}
          <aside className="min-w-0 space-y-4">
            <div className="lg:sticky lg:top-8 space-y-4">
              <ConnectionCard connected={connected} tableRef={user.tableRef ?? user.reference} large />
              <div className="glass p-5">
                <div className="mb-3 flex items-center justify-between">
                  <div className="text-xs uppercase tracking-[0.25em] text-white/50">Live staff feed</div>
                  <div className="text-xs text-white/50">{activeCount} active</div>
                </div>
                <div ref={feedRef} className="max-h-[62vh] space-y-3 overflow-y-auto pr-1">
                  {tickets.length === 0 && (
                    <div className="rounded-xl border border-white/5 bg-black/30 px-4 py-6 text-center text-sm text-white/40">
                      No requests yet. Tap a quick action above to open a live channel with staff.
                    </div>
                  )}
                  {tickets.map((t) => <TicketCard key={t.id} ticket={t} tableRef={user.tableRef ?? user.reference} guestName={user.fullName} />)}
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

function SessionCard({ user, activeCount }: { user: AvaUser; activeCount: number }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="text-[10px] uppercase tracking-widest text-white/40">Guest</div>
      <div className="mt-0.5 truncate text-sm font-semibold text-white">{user.fullName}</div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
        <div className="rounded-lg bg-black/30 px-2 py-1.5">
          <div className="text-white/40">Table</div>
          <div className="font-mono text-white">{user.tableRef ?? user.reference}</div>
        </div>
        <div className="rounded-lg bg-black/30 px-2 py-1.5">
          <div className="text-white/40">Active</div>
          <div className="font-mono text-[color:var(--cyan-glow)]">{activeCount}</div>
        </div>
      </div>
    </div>
  );
}

function ConnectionCard({ connected, tableRef, large }: { connected: boolean; tableRef: string; large?: boolean }) {
  return (
    <div className={`rounded-2xl border ${connected ? "border-emerald-400/30 bg-emerald-500/[0.05]" : "border-red-400/30 bg-red-500/[0.05]"} p-4`}>
      <div className="flex items-center gap-3">
        <div className={`relative grid h-9 w-9 place-items-center rounded-xl ${connected ? "bg-emerald-500/15 text-emerald-300" : "bg-red-500/15 text-red-300"}`}>
          <Wifi className="h-4 w-4" />
          {connected && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-ping rounded-full bg-emerald-400/70" />}
        </div>
        <div className="min-w-0">
          <div className={`text-xs font-semibold ${connected ? "text-emerald-200" : "text-red-200"}`}>
            {connected ? "Connected to Kitchen & Waiter Station" : "Reconnecting…"}
          </div>
          <div className="text-[11px] text-white/50">Table {tableRef}</div>
        </div>
      </div>
      {large && (
        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[10px] text-white/60">
          {["Waiter", "Kitchen", "Bar"].map((s) => (
            <div key={s} className="rounded-lg bg-black/30 px-2 py-1.5">
              <div className="text-white/40">{s}</div>
              <div className="text-emerald-300">● Online</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TicketCard({ ticket, tableRef, guestName }: { ticket: Ticket; tableRef: string; guestName: string }) {
  const meta = statusMeta(ticket.status);
  const Icon = ticket.channel === "kitchen" ? ChefHat : Bell;
  return (
    <div className="rounded-xl border border-white/10 bg-black/40 p-3">
      <div className="flex items-start gap-3">
        <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
          ticket.channel === "kitchen" ? "bg-amber-500/15 text-amber-300" : "bg-[color:var(--cyan-glow)]/10 text-[color:var(--cyan-glow)]"
        }`}>
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="truncate text-sm font-semibold text-white">{ticket.title}</div>
            <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-widest ${meta.cls}`}>
              {meta.icon}{meta.label}
            </span>
          </div>
          <div className="mt-1 text-xs text-white/70">{ticket.body}</div>
          <div className="mt-1 text-[10px] uppercase tracking-widest text-white/40">
            {ticket.id} · {new Date(ticket.createdAt).toLocaleTimeString()} · {ticket.channel}
          </div>

          {ticket.responses.length > 0 && (
            <ul className="mt-2 space-y-1">
              {ticket.responses.map((r, i) => (
                <li key={i} className="rounded-lg bg-white/5 px-2 py-1.5 text-[11px] text-white/80">
                  <span className="text-[color:var(--cyan-glow)]">{r.from}:</span> {r.text}
                </li>
              ))}
            </ul>
          )}

          {/* Auto docket */}
          <details className="mt-2 text-[11px] text-white/60">
            <summary className="cursor-pointer text-white/50 hover:text-white">View live docket</summary>
            <div className="mt-2 rounded-lg border border-white/10 bg-white/[0.03] p-2 font-mono text-[10px] leading-relaxed">
              <div>DOCKET · {ticket.id}</div>
              <div>Guest: {guestName}</div>
              <div>Table: {tableRef}</div>
              <div>Channel: {ticket.channel}</div>
              <div>Importance: {ticket.channel === "kitchen" && /allergy|allergic/i.test(ticket.body) ? "URGENT" : "ROUTINE"}</div>
              <div>Details: {ticket.body}</div>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}

function statusMeta(s: TicketStatus): { label: string; icon: React.ReactNode; cls: string } {
  switch (s) {
    case "queued": return { label: "Queued", icon: <Clock className="h-3 w-3" />, cls: "border-white/20 text-white/70" };
    case "acknowledged": return { label: "Seen", icon: <CheckCircle2 className="h-3 w-3" />, cls: "border-[color:var(--cyan-glow)]/40 text-[color:var(--cyan-glow)]" };
    case "in-progress": return { label: "On the way", icon: <Sparkles className="h-3 w-3" />, cls: "border-amber-400/50 text-amber-200" };
    case "resolved": return { label: "Done", icon: <CheckCircle2 className="h-3 w-3" />, cls: "border-emerald-400/40 text-emerald-200" };
  }
}

function simulateStaffFlow(
  id: string,
  channel: "waiter" | "kitchen" | "bar",
  set: React.Dispatch<React.SetStateAction<Ticket[]>>,
) {
  const staff =
    channel === "kitchen" ? "Chef Sipho" : channel === "bar" ? "Bartender Kabelo" : "Waiter Amy";
  const inProgress =
    channel === "kitchen"
      ? "Preparing your order."
      : channel === "bar"
      ? "Pouring your drinks now."
      : "Heading to your table.";
  const step = (delay: number, patch: (t: Ticket) => Ticket) =>
    window.setTimeout(() => set((prev) => prev.map((t) => (t.id === id ? patch(t) : t))), delay);
  step(1200, (t) => ({
    ...t,
    status: "acknowledged",
    responses: [...t.responses, { at: Date.now(), from: staff, text: "Received — on it now." }],
  }));
  step(4200, (t) => ({
    ...t,
    status: "in-progress",
    responses: [...t.responses, { at: Date.now(), from: staff, text: inProgress }],
  }));
  step(8500, (t) => ({
    ...t,
    status: "resolved",
    responses: [...t.responses, { at: Date.now(), from: staff, text: "All done — anything else?" }],
  }));
}


function loadTickets(ref: string): Ticket[] {
  try {
    const raw = localStorage.getItem(TICKETS_KEY(ref));
    return raw ? (JSON.parse(raw) as Ticket[]) : [];
  } catch { return []; }
}

function saveTickets(ref: string, list: Ticket[]) {
  try { localStorage.setItem(TICKETS_KEY(ref), JSON.stringify(list.slice(0, 40))); } catch {}
}
