import { Home, FileText, History, Settings2, LogOut, ChevronsLeft, ChevronsRight, Sparkles, X } from "lucide-react";
import type { AvaUser } from "@/lib/ava/auth";

type NavKey = "capture" | "documents" | "history" | "settings";

const ITEMS: { key: NavKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "capture", label: "Home / Dashboard", icon: Home },
  { key: "documents", label: "Documents", icon: FileText },
  { key: "history", label: "Active Shift Logs", icon: History },
  { key: "settings", label: "Preferences", icon: Settings2 },
];

function BrandBlock({ collapsed }: { collapsed: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[color:var(--cyan-glow)]/15 text-[color:var(--cyan-glow)]">
        <Sparkles className="h-5 w-5" />
        <span className="absolute inset-0 rounded-xl ring-1 ring-[color:var(--cyan-glow)]/40" />
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-white">Zero-Form AVA</div>
          <div className="truncate text-[10px] uppercase tracking-[0.2em] text-white/40">Voice concierge</div>
        </div>
      )}
    </div>
  );
}

function NavList({
  active,
  onNavigate,
  collapsed,
}: {
  active: NavKey;
  onNavigate: (k: NavKey) => void;
  collapsed: boolean;
}) {
  return (
    <nav className="flex flex-col gap-1">
      {ITEMS.map(({ key, label, icon: Icon }) => {
        const isActive = active === key;
        return (
          <button
            key={key}
            onClick={() => onNavigate(key)}
            className={`group relative flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
              isActive ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white"
            }`}
          >
            {isActive && (
              <span className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r bg-[color:var(--cyan-glow)] shadow-[0_0_12px_var(--cyan-glow)]" />
            )}
            <Icon className={`h-4 w-4 shrink-0 ${isActive ? "text-[color:var(--cyan-glow)]" : ""}`} />
            {!collapsed && <span className="truncate">{label}</span>}
          </button>
        );
      })}
    </nav>
  );
}

function UserFooter({
  user,
  collapsed,
  onToggleCollapse,
  onSignOut,
  hideCollapse,
}: {
  user: AvaUser;
  collapsed: boolean;
  onToggleCollapse?: () => void;
  onSignOut: () => void;
  hideCollapse?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      {!collapsed && (
        <div className="glass flex items-center gap-3 p-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[color:var(--indigo-deep)] to-[color:var(--cobalt)] text-sm font-semibold text-white">
            {user.fullName.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-white">{user.fullName}</div>
            <div className="truncate text-[10px] uppercase tracking-wider text-white/40">{user.reference}</div>
          </div>
        </div>
      )}

      {!hideCollapse && onToggleCollapse && (
        <button
          onClick={onToggleCollapse}
          className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/70 transition hover:bg-white/10"
        >
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <><ChevronsLeft className="h-4 w-4" /> Collapse</>}
        </button>
      )}

      <button
        onClick={onSignOut}
        className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-3 text-sm font-medium text-red-200 transition hover:bg-red-500/20"
      >
        <LogOut className="h-4 w-4" />
        {!collapsed && "Sign out"}
      </button>
    </div>
  );
}

export function Sidebar({
  user,
  active,
  onNavigate,
  onSignOut,
  collapsed,
  onToggleCollapse,
}: {
  user: AvaUser;
  active: NavKey;
  onNavigate: (k: NavKey) => void;
  onSignOut: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}) {
  return (
    <aside
      className={`hidden lg:flex sticky top-0 h-screen shrink-0 flex-col justify-between border-r border-white/10 bg-black/40 p-6 backdrop-blur-xl transition-[width] duration-300 ${
        collapsed ? "w-[88px]" : "w-[260px]"
      }`}
    >
      <div className="flex min-h-0 flex-col gap-8">
        <BrandBlock collapsed={collapsed} />
        <NavList active={active} onNavigate={onNavigate} collapsed={collapsed} />
      </div>
      <UserFooter user={user} collapsed={collapsed} onToggleCollapse={onToggleCollapse} onSignOut={onSignOut} />
    </aside>
  );
}

/** Mobile slide-out drawer — same items as the desktop sidebar. */
export function MobileDrawer({
  open,
  onClose,
  user,
  active,
  onNavigate,
  onSignOut,
}: {
  open: boolean;
  onClose: () => void;
  user: AvaUser;
  active: NavKey;
  onNavigate: (k: NavKey) => void;
  onSignOut: () => void;
}) {
  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity lg:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={onClose}
      />
      <aside
        className={`fixed left-0 top-0 z-50 flex h-full w-[82%] max-w-[320px] flex-col justify-between border-r border-white/10 bg-[#0b0a1f]/95 p-6 backdrop-blur-xl transition-transform duration-300 lg:hidden ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col gap-8">
          <div className="flex items-center justify-between">
            <BrandBlock collapsed={false} />
            <button
              onClick={onClose}
              className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/70"
              aria-label="Close menu"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <NavList
            active={active}
            collapsed={false}
            onNavigate={(k) => {
              onNavigate(k);
              onClose();
            }}
          />
        </div>
        <UserFooter user={user} collapsed={false} onSignOut={onSignOut} hideCollapse />
      </aside>
    </>
  );
}

/** Persistent bottom tab bar for phones — always reachable even when the drawer is closed. */
export function MobileTabBar({
  active,
  onNavigate,
  onOpenDrawer,
  onSignOut,
}: {
  active: NavKey;
  onNavigate: (k: NavKey) => void;
  onOpenDrawer: () => void;
  onSignOut: () => void;
}) {
  const tabs: { key: NavKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: "capture", label: "Home", icon: Home },
    { key: "history", label: "Logs", icon: History },
    { key: "documents", label: "Docs", icon: FileText },
  ];
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-white/10 bg-black/90 px-2 py-2 backdrop-blur-xl lg:hidden"
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 0.5rem)" }}
    >
      {tabs.map(({ key, label, icon: Icon }) => {
        const isActive = active === key;
        return (
          <button
            key={key}
            onClick={() => onNavigate(key)}
            className={`flex min-h-[52px] min-w-[56px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[10px] uppercase tracking-wider transition ${
              isActive ? "text-[color:var(--cyan-glow)]" : "text-white/60"
            }`}
          >
            <Icon className="h-5 w-5" />
            {label}
          </button>
        );
      })}
      <button
        onClick={onOpenDrawer}
        className="flex min-h-[52px] min-w-[56px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[10px] uppercase tracking-wider text-white/60"
      >
        <Settings2 className="h-5 w-5" />
        Menu
      </button>
      <button
        onClick={onSignOut}
        className="flex min-h-[52px] min-w-[56px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[10px] uppercase tracking-wider text-red-300"
      >
        <LogOut className="h-5 w-5" />
        Out
      </button>
    </nav>
  );
}
