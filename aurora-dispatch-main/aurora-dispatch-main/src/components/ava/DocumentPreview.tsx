import type { Sector, Priority } from "@/lib/ava/parser";
import type { AvaUser } from "@/lib/ava/auth";

export type DocketData = {
  sector: Sector;
  user: AvaUser;
  location: string;
  serviceType: string;
  priority: Priority;
  notes: string;
  transcript: string;
  signature: string | null;
  checklist: { label: string; checked: boolean }[];
  createdAt: number;
};

const SECTOR_META: Record<Sector, { emoji: string; title: string; subtitle: string; accent: string }> = {
  hotel: {
    emoji: "🏨",
    title: "Guest Service & Maintenance Request",
    subtitle: "Hospitality Operations · Front-of-House Dispatch",
    accent: "Booking Ref",
  },
  landlord: {
    emoji: "🏠",
    title: "Property Maintenance Docket",
    subtitle: "Tenancy Operations · Structural Follow-Up",
    accent: "Lease Ref",
  },
  restaurant: {
    emoji: "🍽️",
    title: "Kitchen & Sanitation Checklist",
    subtitle: "Restaurant Operations · Service Prep",
    accent: "Venue Ref",
  },
};

const SEVERITY_META: Record<
  Priority,
  { label: string; border: string; frame: string; narrative: string; badge: string; banner?: string; topStripe: string }
> = {
  routine: {
    label: "Routine",
    border: "border-slate-200",
    frame: "shadow-md",
    narrative: "border-slate-200 bg-slate-50",
    badge: "bg-slate-100 text-slate-700 border-slate-300",
    topStripe: "#4F46E5",
  },
  urgent: {
    label: "Urgent",
    border: "border-amber-500",
    frame: "shadow-[0_0_0_2px_rgba(245,158,11,0.55)]",
    narrative: "border-amber-300 bg-amber-50",
    badge: "bg-amber-500 text-white border-amber-600",
    topStripe: "#F59E0B",
  },
  immediate: {
    label: "Immediate Threat",
    border: "border-red-600",
    frame: "shadow-[0_0_0_3px_rgba(220,38,38,0.85),0_0_40px_-5px_rgba(220,38,38,0.9)]",
    narrative: "border-red-300 bg-red-50",
    badge: "bg-red-600 text-white border-red-700 animate-pulse",
    banner: "CRITICAL INCIDENT DOCKET — IMMEDIATE DISPATCH REQUIRED",
    topStripe: "#DC2626",
  },
};

export function DocumentPreview({ data }: { data: DocketData }) {
  const meta = SECTOR_META[data.sector];
  const sev = SEVERITY_META[data.priority];
  const created = new Date(data.createdAt);

  return (
    <div
      id="print-area"
      className={`mx-auto w-full rounded-2xl bg-white text-slate-900 ${sev.frame} print:shadow-none`}
      style={{ borderTop: `4px solid ${sev.topStripe}` }}
    >
      {sev.banner && (
        <div className="bg-red-600 px-6 py-2.5 text-center text-xs font-black uppercase tracking-[0.3em] text-white">
          ⚠ {sev.banner} ⚠
        </div>
      )}

      <div className={`p-8 border-2 border-t-0 ${sev.border} rounded-b-2xl`}>
        <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.3em] text-indigo-700">Zero-Form AVA</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {meta.emoji} {meta.title}
            </div>
            <div className="text-xs text-slate-500">{meta.subtitle}</div>
          </div>
          <div className="text-right text-xs text-slate-500">
            <div><span className="font-semibold text-slate-700">Docket #</span> {docketNumber(data)}</div>
            <div>{created.toLocaleString()}</div>
            <div className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${sev.badge}`}>
              {sev.label}
            </div>
          </div>
        </div>

        <section className="mt-5 grid grid-cols-2 gap-4 text-sm">
          <Field label="Prepared by" value={data.user.fullName} />
          <Field label="Contact" value={data.user.email} />
          <Field label={meta.accent} value={data.user.reference} />
          <Field label="Service type" value={data.serviceType || "—"} bold={data.priority !== "routine"} />
          <Field label="Location / Room / Table" value={data.location || "—"} bold={data.priority !== "routine"} />
          <Field label="Severity" value={sev.label.toUpperCase()} />
        </section>

        <section className="mt-6">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.25em] text-slate-500">{sectionTitle(data.sector)}</h3>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
            {data.checklist.map((c, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className={`grid h-4 w-4 place-items-center rounded border ${c.checked ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-400 bg-white"}`}>
                  {c.checked && <span className="text-[10px] leading-none">✓</span>}
                </span>
                <span className={c.checked ? "text-slate-900" : "text-slate-500"}>{c.label}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-6">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.25em] text-slate-500">Narrative & voice notes</h3>
          <p className={`whitespace-pre-wrap rounded-lg border p-3 text-sm leading-relaxed text-slate-800 ${sev.narrative}`}>
            {data.transcript.trim() || data.notes || "Voice notes will appear here once the recording is captured."}
          </p>
        </section>

        <section className="mt-6 grid grid-cols-2 gap-6">
          <div>
            <div className="mb-1 text-xs font-bold uppercase tracking-[0.25em] text-slate-500">Guest / Client authorization</div>
            <div className="h-24 rounded border border-slate-300 bg-white p-2">
              {data.signature ? (
                <img src={data.signature} alt="signature" className="h-full w-full object-contain" />
              ) : (
                <div className="grid h-full place-items-center text-xs text-slate-400">Awaiting signature</div>
              )}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">{data.user.fullName}</div>
          </div>
          <div>
            <div className="mb-1 text-xs font-bold uppercase tracking-[0.25em] text-slate-500">Dispatch route</div>
            <div className="rounded border border-slate-300 bg-slate-50 p-3 text-xs text-slate-700">
              <div><span className="font-semibold">Channel:</span> Secure PDF · Zero-Form AVA</div>
              <div><span className="font-semibold">Sector:</span> {sectionTitle(data.sector)}</div>
              <div><span className="font-semibold">Status:</span> {data.priority === "immediate" ? "IMMEDIATE DISPATCH" : "Ready for dispatch"}</div>
            </div>
          </div>
        </section>

        <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-3 text-[10px] uppercase tracking-widest text-slate-400">
          <span>Zero-Form AVA · Voice-First Docket System</span>
          <span>Page 1 of 1</span>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div>
      <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{label}</div>
      <div className={`text-slate-900 ${bold ? "text-base font-bold" : ""}`}>{value}</div>
    </div>
  );
}

function sectionTitle(sector: Sector) {
  switch (sector) {
    case "hotel": return "Issue classification checklist";
    case "landlord": return "Property condition checklist";
    case "restaurant": return "Sanitation & kitchen checklist";
  }
}

export function defaultChecklist(sector: Sector) {
  switch (sector) {
    case "hotel":
      return [
        { label: "Guest present in room", checked: false },
        { label: "Access authorization confirmed", checked: false },
        { label: "Damage documented with photos", checked: false },
        { label: "Compensation policy reviewed", checked: false },
        { label: "Housekeeping follow-up scheduled", checked: false },
        { label: "Front desk notified", checked: false },
      ];
    case "landlord":
      return [
        { label: "Tenant contacted", checked: false },
        { label: "Structural photos captured", checked: false },
        { label: "Insurance advised (if needed)", checked: false },
        { label: "Contractor quoted", checked: false },
        { label: "Follow-up visit scheduled", checked: false },
      ];
    case "restaurant":
      return [
        { label: "Fridge temperatures logged", checked: false },
        { label: "Surfaces sanitized", checked: false },
        { label: "Grease trap inspected", checked: false },
        { label: "Stock rotation checked", checked: false },
        { label: "Staff hygiene sign-off", checked: false },
      ];
  }
}

function docketNumber(d: DocketData) {
  const prefix = { hotel: "HTL", landlord: "LSE", restaurant: "RST" }[d.sector];
  const sev = { routine: "R", urgent: "U", immediate: "I" }[d.priority];
  const suffix = String(d.createdAt).slice(-6);
  return `${prefix}-${sev}-${suffix}`;
}
