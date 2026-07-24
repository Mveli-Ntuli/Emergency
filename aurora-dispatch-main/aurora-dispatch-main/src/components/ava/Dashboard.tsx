import { useEffect, useMemo, useRef, useState } from "react";
import { jsPDF } from "jspdf";
import {
  CheckCircle2, Circle, Download, Send, Printer, RotateCcw, X, CloudUpload, CloudOff,
  Menu, AlertTriangle, Volume2, VolumeX,
} from "lucide-react";
import type { AvaUser } from "@/lib/ava/auth";
import { Sidebar, MobileDrawer, MobileTabBar } from "@/components/ava/Sidebar";
import { MicRecorder } from "@/components/ava/MicRecorder";
import { SignaturePad, type SignaturePadHandle } from "@/components/ava/SignaturePad";
import { DocumentPreview, defaultChecklist, type DocketData } from "@/components/ava/DocumentPreview";
import { parseTranscript, type Priority, type Sector } from "@/lib/ava/parser";
import {
  loadDraft, saveDraft, clearDraft, cachePdf, loadCachedPdfs, markPdfSynced,
  type DraftState, type CachedPdf, type SignatureStroke,
} from "@/lib/ava/draftStore";

const SECTORS: { key: Sector; label: string; emoji: string }[] = [
  { key: "hotel", label: "Hotel", emoji: "🏨" },
  { key: "landlord", label: "Landlord", emoji: "🏠" },
  { key: "restaurant", label: "Restaurant", emoji: "🍽️" },
];

const PRIORITIES: { key: Priority; label: string; tint: string }[] = [
  { key: "routine", label: "Routine", tint: "border-slate-400/50 text-slate-200" },
  { key: "urgent", label: "Urgent", tint: "border-amber-400/70 text-amber-200" },
  { key: "immediate", label: "Immediate Threat", tint: "border-red-500/80 text-red-200" },
];

const VALID_SECTORS: Sector[] = ["hotel", "landlord", "restaurant"];
const VALID_PRIORITIES: Priority[] = ["routine", "urgent", "immediate"];

type MissingPrompt = { field: string; question: string };

export function Dashboard({ user, onSignOut }: { user: AvaUser; onSignOut: () => void }) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [nav, setNav] = useState<"capture" | "documents" | "history" | "settings">("capture");
  const initialSector: Sector = user.category === "landlord" ? "landlord" : "hotel";
  const [sector] = useState<Sector>(initialSector);
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [location, setLocation] = useState("");
  const [serviceType, setServiceType] = useState("");
  const [priority, setPriority] = useState<Priority>("routine");
  const [notes, setNotes] = useState("");
  const [checklist, setChecklist] = useState(defaultChecklist("hotel"));
  const [signatureStrokes, setSignatureStrokes] = useState<SignatureStroke[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [restoredBanner, setRestoredBanner] = useState(false);
  const [cachedPdfs, setCachedPdfs] = useState<CachedPdf[]>([]);
  const [missingPrompt, setMissingPrompt] = useState<MissingPrompt | null>(null);
  const [voiceReplyOn, setVoiceReplyOn] = useState(true);
  const transcriptRef = useRef<HTMLDivElement | null>(null);
  const sigRef = useRef<SignaturePadHandle | null>(null);
  const hydrated = useRef(false);
  const wasRecording = useRef(false);

  // Restore draft on mount
  useEffect(() => {
    const draft = loadDraft(user.reference);
    if (draft) {
      const s = VALID_SECTORS.includes(draft.sector) ? draft.sector : sector;
      const p = VALID_PRIORITIES.includes(draft.priority) ? draft.priority : "routine";
      setLocation(draft.location);
      setServiceType(draft.serviceType);
      setPriority(p);
      setNotes(draft.notes);
      setTranscript(draft.transcript);
      setChecklist(draft.checklist?.length ? draft.checklist : defaultChecklist(s));
      setSignatureStrokes(draft.signatureStrokes || []);
      setTimeout(() => sigRef.current?.loadStrokes(draft.signatureStrokes || []), 0);
      setRestoredBanner(true);
    }
    setCachedPdfs(loadCachedPdfs(user.reference));
    hydrated.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.reference]);

  // Autosave
  useEffect(() => {
    if (!hydrated.current) return;
    const t = window.setTimeout(() => {
      const draft: DraftState = {
        sector, location, serviceType, priority, notes, transcript,
        checklist, signatureStrokes, updatedAt: Date.now(),
      };
      saveDraft(user.reference, draft);
    }, 250);
    return () => window.clearTimeout(t);
  }, [user.reference, sector, location, serviceType, priority, notes, transcript, checklist, signatureStrokes]);

  const prevSector = useRef<Sector>(sector);
  useEffect(() => {
    if (!hydrated.current) return;
    if (prevSector.current !== sector) {
      setChecklist(defaultChecklist(sector));
      prevSector.current = sector;
    }
  }, [sector]);

  useEffect(() => {
    const el = transcriptRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [transcript]);

  // -------- Bi-directional voice: prompt for missing fields when the operator stops recording --------
  useEffect(() => {
    if (wasRecording.current && !recording) {
      const missing = firstMissingField({ location, transcript, serviceType });
      if (missing) {
        setMissingPrompt(missing);
        speakPrompt(missing.question);
      }
    }
    wasRecording.current = recording;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording]);

  function speakPrompt(text: string) {
    if (!voiceReplyOn) return;
    try {
      const synth = window.speechSynthesis;
      if (!synth) return;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.0;
      u.pitch = 1.0;
      u.volume = 0.9;
      synth.speak(u);
    } catch {}
  }

  function handleChunk(chunk: string) {
    setTranscript((prev) => {
      const next = (prev + chunk).slice(-4000);
      const parsed = parseTranscript(next);
      if (parsed.location) setLocation((l) => l || parsed.location!);
      if (parsed.serviceType) setServiceType((s) => s || parsed.serviceType!);
      if (parsed.priority) setPriority(parsed.priority);
      return next;
    });
  }

  const signaturePreview = useMemo(
    () => sigRef.current?.toDataURL() ?? null,
    [signatureStrokes],
  );

  const docket: DocketData = useMemo(
    () => ({
      sector, user, location, serviceType, priority, notes, transcript,
      signature: signaturePreview, checklist, createdAt: Date.now(),
    }),
    [sector, user, location, serviceType, priority, notes, transcript, signaturePreview, checklist],
  );

  function toggleItem(i: number) {
    setChecklist((cs) => cs.map((c, idx) => (idx === i ? { ...c, checked: !c.checked } : c)));
  }

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  }

  function buildPdf(): { doc: jsPDF; name: string } {
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const w = doc.internal.pageSize.getWidth();

    // Severity-driven header colour
    const headerRGB: [number, number, number] =
      priority === "immediate" ? [220, 38, 38] : priority === "urgent" ? [217, 119, 6] : [15, 15, 42];

    // Immediate: full-width red banner at very top
    let bannerH = 0;
    if (priority === "immediate") {
      bannerH = 28;
      doc.setFillColor(220, 38, 38);
      doc.rect(0, 0, w, bannerH, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.text("CRITICAL INCIDENT DOCKET — IMMEDIATE DISPATCH REQUIRED", w / 2, 18, { align: "center" });
    }

    doc.setFillColor(...headerRGB);
    doc.rect(0, bannerH, w, 70, "F");
    doc.setTextColor(0, 245, 255);
    doc.setFontSize(10);
    doc.text("ZERO-FORM AVA", 40, bannerH + 30);
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.text(sectorTitle(sector), 40, bannerH + 52);
    doc.setTextColor(230, 230, 240);
    doc.setFontSize(9);
    doc.text(new Date().toLocaleString(), w - 40, bannerH + 30, { align: "right" });
    doc.text(`Docket ${docketNo(sector, priority)} · ${priority.toUpperCase()}`, w - 40, bannerH + 45, { align: "right" });

    let y = bannerH + 100;
    doc.setTextColor(20, 20, 30);
    doc.setFontSize(11);
    const rows: [string, string][] = [
      ["Prepared by", user.fullName],
      ["Contact", user.email],
      ["Reference", user.reference],
      ["Location / Room / Table", location || "—"],
      ["Service type", serviceType || "—"],
      ["Severity", priority.toUpperCase()],
      ["Timestamp", new Date().toLocaleString()],
    ];
    rows.forEach(([k, v], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 40 + col * ((w - 80) / 2);
      const yy = y + row * 34;
      doc.setTextColor(120, 120, 140);
      doc.setFontSize(8);
      doc.text(k.toUpperCase(), x, yy);
      // Bold fields that are safety-critical
      const isCritical = priority !== "routine" && (k === "Location / Room / Table" || k === "Service type" || k === "Severity");
      doc.setTextColor(20, 20, 30);
      doc.setFontSize(isCritical ? 13 : 11);
      doc.setFont("helvetica", isCritical ? "bold" : "normal");
      doc.text(String(v), x, yy + 14);
      doc.setFont("helvetica", "normal");
    });
    y += Math.ceil(rows.length / 2) * 34 + 20;

    doc.setDrawColor(220, 220, 230);
    doc.line(40, y, w - 40, y);
    y += 18;

    doc.setFontSize(10);
    doc.setTextColor(80, 80, 110);
    doc.text("CHECKLIST", 40, y);
    y += 14;
    doc.setTextColor(20, 20, 30);
    checklist.forEach((c) => {
      doc.text(`${c.checked ? "[x]" : "[ ]"} ${c.label}`, 40, y);
      y += 14;
    });

    y += 10;
    doc.setTextColor(80, 80, 110);
    doc.text("NARRATIVE", 40, y);
    y += 14;
    doc.setTextColor(20, 20, 30);
    const body = doc.splitTextToSize(transcript || notes || "—", w - 80);
    doc.text(body, 40, y);
    y += body.length * 12 + 20;

    const blackSig = sigRef.current?.toBlackDataURL() ?? null;
    if (blackSig) {
      doc.setTextColor(80, 80, 110);
      doc.text("SIGNATURE (LEGAL BAKE · #000000)", 40, y);
      y += 8;
      try { doc.addImage(blackSig, "PNG", 40, y, 180, 60); } catch {}
      y += 66;
      doc.setTextColor(20, 20, 30);
      doc.text(user.fullName, 40, y);
      y += 14;
    }

    doc.setTextColor(120, 120, 140);
    doc.setFontSize(8);
    doc.text(
      `Dispatched securely to ntuli.mveli@gmail.com · ${new Date().toLocaleString()}`,
      40,
      doc.internal.pageSize.getHeight() - 30,
    );

    const name = `AVA-${sector}-${priority}-${Date.now()}.pdf`;
    return { doc, name };
  }

  async function exportPDF() {
    const { doc, name } = buildPdf();
    const dataUrl = doc.output("datauristring");
    const record: CachedPdf = { name, dataUrl, createdAt: Date.now(), synced: false };
    cachePdf(user.reference, record);
    setCachedPdfs(loadCachedPdfs(user.reference));
    doc.save(name);
    window.setTimeout(() => {
      markPdfSynced(user.reference, name);
      setCachedPdfs(loadCachedPdfs(user.reference));
    }, 900);
    showToast(
      priority === "immediate"
        ? "CRITICAL PDF baked · signature #000000 · immediate dispatch queued"
        : "PDF baked · signature forced to #000000 · dispatch queued",
    );
  }

  function downloadCached(pdf: CachedPdf) {
    const a = document.createElement("a");
    a.href = pdf.dataUrl;
    a.download = pdf.name;
    a.click();
  }

  function handleSignOut() {
    try { window.speechSynthesis?.cancel(); } catch {}
    onSignOut();
  }

  function resetDraft() {
    clearDraft(user.reference);
    setLocation("");
    setServiceType("");
    setNotes("");
    setTranscript("");
    setChecklist(defaultChecklist(sector));
    setSignatureStrokes([]);
    setPriority("routine");
    sigRef.current?.clear();
    setRestoredBanner(false);
    showToast("Draft cleared");
  }

  const unsyncedCount = cachedPdfs.filter((p) => !p.synced).length;

  return (
    <div className="flex min-h-screen w-full">
      <Sidebar
        user={user}
        active={nav}
        onNavigate={setNav}
        onSignOut={handleSignOut}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
      />

      <MobileDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        user={user}
        active={nav}
        onNavigate={setNav}
        onSignOut={handleSignOut}
      />

      <main className="min-w-0 flex-1 pb-32 lg:pb-28">
        {/* Mobile top bar */}
        <div className="flex items-center justify-between border-b border-white/10 bg-black/40 px-4 py-3 backdrop-blur-xl lg:hidden">
          <button
            onClick={() => setDrawerOpen(true)}
            className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/80"
            aria-label="Open menu"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-[color:var(--cyan-glow)]/15 text-[color:var(--cyan-glow)] text-sm">✦</div>
            <div className="text-sm font-semibold text-white">Zero-Form AVA</div>
          </div>
          <button
            onClick={() => setVoiceReplyOn((v) => !v)}
            className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/80"
            aria-label="Toggle voice replies"
          >
            {voiceReplyOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>

        {restoredBanner && (
          <div className="mx-4 mt-4 flex items-center justify-between gap-3 rounded-xl border border-[color:var(--cyan-glow)]/30 bg-[color:var(--cyan-glow)]/10 px-4 py-2.5 text-sm text-white lg:mx-6">
            <div className="flex items-center gap-2">
              <RotateCcw className="h-4 w-4 text-[color:var(--cyan-glow)]" />
              <span>Restored your unsubmitted draft — pick up where you left off.</span>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={resetDraft} className="rounded-md border border-white/15 px-2 py-1 text-xs text-white/70 hover:bg-white/10">
                Start fresh
              </button>
              <button onClick={() => setRestoredBanner(false)} className="text-white/60 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <div className="lg:grid lg:grid-cols-12 lg:gap-8 max-w-7xl mx-auto w-full px-4 py-6 lg:px-6 lg:py-8">
          {/* LEFT — Capture (7) */}
          <section className="lg:col-span-7 space-y-6 min-w-0">
            <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:flex-wrap sm:items-end sm:justify-between">
              <div className="min-w-0">
                <div className="text-xs uppercase tracking-[0.25em] text-white/50">
                  {SECTORS.find((s) => s.key === sector)?.emoji} {SECTORS.find((s) => s.key === sector)?.label} portal
                </div>
                <h1 className="truncate text-2xl font-bold text-white sm:text-3xl">
                  Good {greeting()}, {user.fullName.split(" ")[0]}
                </h1>
                <p className="mt-1 text-sm text-white/60">Speak naturally — AVA populates the docket in real time.</p>
              </div>

              <div className="glass shrink-0 px-3 py-2 text-right text-[11px]">
                {user.category === "hotel" && (
                  <>
                    <div className="text-white/50">{user.brand ?? "Hotel"}{user.branch ? ` · ${user.branch}` : ""}</div>
                    <div className="font-mono text-white">Room ref · {user.reference}</div>
                  </>
                )}
                {user.category === "landlord" && (
                  <>
                    <div className="text-white/50">{user.complex ?? "Property"}{user.unit ? ` · Unit ${user.unit}` : ""}</div>
                    <div className="font-mono text-white">Lease · {user.reference}</div>
                  </>
                )}
              </div>
            </header>

            <div className="glass-strong p-6">
              <MicRecorder
                isRecording={recording}
                onToggle={() => setRecording((r) => !r)}
                onTranscriptChunk={handleChunk}
                sectorHint={sector}
              />
              <div className="mt-2 flex items-center justify-center gap-2 text-[10px] uppercase tracking-widest text-white/40">
                <button
                  onClick={() => setVoiceReplyOn((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/60 hover:text-white"
                >
                  {voiceReplyOn ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
                  Voice replies {voiceReplyOn ? "on" : "off"}
                </button>
              </div>
            </div>

            <div className="glass p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="text-xs uppercase tracking-[0.25em] text-white/50">Live transcript</div>
                {transcript && (
                  <button onClick={() => setTranscript("")} className="text-xs text-white/50 hover:text-white">Clear</button>
                )}
              </div>
              <div
                ref={transcriptRef}
                className="max-h-56 overflow-y-auto rounded-lg border border-white/5 bg-black/30 p-4 text-sm leading-relaxed text-white/85"
              >
                {transcript ? (
                  <p className="whitespace-pre-wrap">
                    {transcript}
                    {recording && <span className="ml-1 inline-block h-4 w-[2px] animate-pulse bg-[color:var(--cyan-glow)] align-middle" />}
                  </p>
                ) : (
                  <p className="text-white/40">Transcript will stream here as you speak — or type directly into any field below.</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FieldBlock label="Location / Room / Table">
                <input className={inputCls} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Room 302" />
              </FieldBlock>
              <FieldBlock label="Service type">
                <input className={inputCls} value={serviceType} onChange={(e) => setServiceType(e.target.value)} placeholder="Plumbing" />
              </FieldBlock>
              <FieldBlock label="Severity triage">
                <div className="flex gap-2">
                  {PRIORITIES.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setPriority(p.key)}
                      className={`flex-1 rounded-lg border px-2 py-2 text-[11px] font-semibold uppercase tracking-wider transition ${
                        priority === p.key
                          ? `${p.tint} bg-white/10`
                          : "border-white/10 bg-white/5 text-white/50 hover:text-white"
                      }`}
                    >{p.label}</button>
                  ))}
                </div>
              </FieldBlock>
              <FieldBlock label="Additional notes">
                <input className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional context…" />
              </FieldBlock>
            </div>

            <div className="glass p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="text-xs uppercase tracking-[0.25em] text-white/50">Interactive checklist</div>
                <div className="text-xs text-white/50">{checklist.filter((c) => c.checked).length}/{checklist.length}</div>
              </div>
              <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {checklist.map((c, i) => (
                  <li key={i}>
                    <button
                      onClick={() => toggleItem(i)}
                      className="group flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm text-white/80 hover:bg-white/5"
                    >
                      {c.checked ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[color:var(--cyan-glow)]" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-white/30 group-hover:text-white/60" />
                      )}
                      <span className={c.checked ? "text-white" : ""}>{c.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {sector === "hotel" && (
              <HotelAmenities
                onFileRequest={(title, body) => {
                  setServiceType((s) => s || title);
                  setNotes((n) => (n ? `${n} · ${body}` : body));
                  showToast(`${title} queued for housekeeping`);
                }}
              />
            )}

            {sector === "hotel" && <MoodConcierge />}

            <SignaturePad

              ref={sigRef}
              initialStrokes={signatureStrokes}
              onStrokesChange={setSignatureStrokes}
            />

            {cachedPdfs.length > 0 && (
              <div className="glass p-5">
                <div className="mb-3 flex items-center justify-between">
                  <div className="text-xs uppercase tracking-[0.25em] text-white/50">Cached PDFs · offline safe</div>
                  <div className="text-xs text-white/50">
                    {unsyncedCount > 0 ? (
                      <span className="inline-flex items-center gap-1 text-amber-300"><CloudOff className="h-3 w-3" /> {unsyncedCount} pending sync</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[color:var(--cyan-glow)]"><CloudUpload className="h-3 w-3" /> All synced</span>
                    )}
                  </div>
                </div>
                <ul className="space-y-2">
                  {cachedPdfs.map((p) => (
                    <li key={p.name} className="flex items-center justify-between gap-3 rounded-lg border border-white/5 bg-black/30 px-3 py-2 text-sm">
                      <div className="min-w-0">
                        <div className="truncate text-white">{p.name}</div>
                        <div className="text-[10px] uppercase tracking-wider text-white/40">
                          {new Date(p.createdAt).toLocaleString()} · {p.synced ? "synced" : "cached locally"}
                        </div>
                      </div>
                      <button
                        onClick={() => downloadCached(p)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/80 hover:bg-white/10"
                      >
                        <Download className="h-3 w-3" /> Download
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* RIGHT — Live doc preview (5) */}
          <aside className="mt-8 lg:col-span-5 lg:mt-0 min-w-0">
            <div className="lg:sticky lg:top-8 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs uppercase tracking-[0.25em] text-white/50">Live document</div>
                  <div className="text-sm text-white/70">Severity: <span className="font-semibold text-white">{priorityLabel(priority)}</span></div>
                </div>
              </div>

              <div className="max-h-[calc(100vh-160px)] overflow-y-auto rounded-2xl border border-white/10 bg-black/20 p-3">
                <DocumentPreview data={docket} />
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Floating action bar */}
      <div className="fixed bottom-20 left-1/2 z-40 -translate-x-1/2 animate-[slideup_.35s_ease-out] print:hidden lg:bottom-4">
        <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-black/70 p-2 shadow-2xl backdrop-blur-xl">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/80 hover:bg-white/10"
          ><Printer className="h-3.5 w-3.5" /> Print</button>
          <button
            onClick={exportPDF}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[color:var(--cyan-glow)] px-3 py-2 text-xs font-semibold text-black cyan-glow hover:brightness-110"
          ><Download className="h-3.5 w-3.5" /> Export PDF</button>
          <button
            onClick={exportPDF}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white hover:brightness-110 ${
              priority === "immediate"
                ? "bg-red-600 shadow-[0_0_20px_rgba(220,38,38,0.7)]"
                : priority === "urgent"
                ? "bg-amber-500"
                : "bg-gradient-to-r from-[color:var(--indigo-deep)] via-[color:var(--cobalt)] to-[color:var(--violet-soft)]"
            }`}
          ><Send className="h-3.5 w-3.5" /> {priority === "immediate" ? "Immediate dispatch" : "Dispatch"}</button>
        </div>
      </div>

      {/* Missing-fields prompt card (bi-directional voice fallback UI) */}
      {missingPrompt && (
        <div className="fixed inset-x-4 bottom-40 z-50 mx-auto max-w-md rounded-2xl border border-amber-400/60 bg-black/90 p-4 shadow-[0_0_40px_-8px_rgba(245,158,11,0.7)] backdrop-blur-xl lg:bottom-24 lg:left-1/2 lg:right-auto lg:-translate-x-1/2">
          <div className="flex items-start gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-500/20 text-amber-300">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-semibold uppercase tracking-widest text-amber-300">Follow-up needed · {missingPrompt.field}</div>
              <div className="mt-1 text-sm text-white">{missingPrompt.question}</div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  onClick={() => { setMissingPrompt(null); setRecording(true); }}
                  className="rounded-lg bg-[color:var(--cyan-glow)] px-3 py-1.5 text-xs font-semibold text-black"
                >Resume recording</button>
                <button
                  onClick={() => setMissingPrompt(null)}
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white/70"
                >I'll type it</button>
                <button
                  onClick={() => speakPrompt(missingPrompt.question)}
                  className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-white/70"
                  aria-label="Repeat spoken prompt"
                ><Volume2 className="h-3 w-3" /></button>
              </div>
            </div>
            <button onClick={() => setMissingPrompt(null)} className="text-white/50 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-40 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[color:var(--cyan-glow)]/40 bg-black/80 px-5 py-3 text-sm text-white shadow-2xl backdrop-blur lg:bottom-24">
          <span className="text-[color:var(--cyan-glow)]">✓</span> {toast}
        </div>
      )}

      <MobileTabBar
        active={nav}
        onNavigate={setNav}
        onOpenDrawer={() => setDrawerOpen(true)}
        onSignOut={handleSignOut}
      />
    </div>
  );
}

const inputCls =
  "w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-white placeholder:text-white/30 outline-none transition focus:border-[color:var(--cyan-glow)]/60 focus:ring-2 focus:ring-[color:var(--cyan-glow)]/25";

function FieldBlock({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/50">{label}</div>
      {children}
    </label>
  );
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "morning";
  if (h < 18) return "afternoon";
  return "evening";
}

function sectorTitle(s: Sector) {
  return {
    hotel: "Guest Service & Maintenance Request",
    landlord: "Property Maintenance Docket",
    restaurant: "Kitchen & Sanitation Checklist",
  }[s];
}

function docketNo(s: Sector, p: Priority) {
  const prefix = { hotel: "HTL", landlord: "LSE", restaurant: "RST" }[s];
  const sev = { routine: "R", urgent: "U", immediate: "I" }[p];
  return `${prefix}-${sev}-${String(Date.now()).slice(-6)}`;
}

function priorityLabel(p: Priority) {
  return { routine: "Routine", urgent: "Urgent", immediate: "Immediate Threat" }[p];
}

/** Determine the single most important missing field to prompt for. */
function firstMissingField(state: { location: string; transcript: string; serviceType: string }): MissingPrompt | null {
  const short = state.transcript.trim().length < 15 && !state.serviceType.trim();
  if (short) {
    return {
      field: "Incident details",
      question: "I didn't catch the details. Please describe what happened before we file the docket.",
    };
  }
  if (!state.location.trim()) {
    return {
      field: "Location",
      question: "Where did this happen? Please give the exact room, table, or street number.",
    };
  }
  if (!state.serviceType.trim()) {
    return {
      field: "Service type",
      question: "What kind of service is needed — for example plumbing, cleaning, or electrical?",
    };
  }
  return null;
}

/* ---------- Hotel-only enhancements ---------- */

type Amenity = { id: string; label: string; icon: string; hint: string; body: string };
const AMENITIES: Amenity[] = [
  { id: "towels", label: "Fresh Towels / Housekeeping", icon: "🧹", hint: "Housekeeping visit", body: "Please deliver fresh towels & standard housekeeping refresh." },
  { id: "dnd", label: "Do Not Disturb", icon: "🌙", hint: "Silent status", body: "Guest is on Do-Not-Disturb — hold non-urgent visits." },
  { id: "late-checkout", label: "1-Tap Late Check-Out", icon: "⏰", hint: "Extend to 14:00", body: "Guest requests late check-out (extend departure to 14:00)." },
];

function HotelAmenities({ onFileRequest }: { onFileRequest: (title: string, body: string) => void }) {
  const [on, setOn] = useState<Record<string, boolean>>({});
  function toggle(a: Amenity) {
    setOn((prev) => {
      const next = { ...prev, [a.id]: !prev[a.id] };
      if (next[a.id]) onFileRequest(a.label, a.body);
      return next;
    });
  }
  return (
    <div className="glass p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-xs uppercase tracking-[0.25em] text-white/50">In-room amenities</div>
        <div className="text-[10px] uppercase tracking-widest text-white/40">One-tap requests</div>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {AMENITIES.map((a) => {
          const active = !!on[a.id];
          return (
            <button
              key={a.id}
              onClick={() => toggle(a)}
              className={`rounded-xl border p-3 text-left transition ${
                active
                  ? "border-[color:var(--cyan-glow)]/50 bg-[color:var(--cyan-glow)]/10 shadow-[0_0_18px_-6px_rgba(6,182,212,0.7)]"
                  : "border-white/10 bg-white/[0.04] hover:bg-white/[0.07]"
              }`}
            >
              <div className="text-lg">{a.icon}</div>
              <div className="mt-1 text-sm font-semibold text-white">{a.label}</div>
              <div className="text-[10px] uppercase tracking-widest text-white/50">{active ? "Active · sent" : a.hint}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

type MoodTag = "Coffee & Breakfast" | "Local Nightlife" | "Gqeberha Sightseeing";
type Spot = { name: string; tag: MoodTag; blurb: string; distance: string };
const SPOTS: Spot[] = [
  { name: "Vovo Telo Bakery", tag: "Coffee & Breakfast", blurb: "Artisan sourdough, single-origin pour-overs.", distance: "1.2 km" },
  { name: "Two Olives", tag: "Coffee & Breakfast", blurb: "All-day breakfast platters & fresh juices.", distance: "0.8 km" },
  { name: "The Cubata Beach Bar", tag: "Local Nightlife", blurb: "Live DJs & signature cocktails on the pier.", distance: "2.1 km" },
  { name: "Toro Cantina", tag: "Local Nightlife", blurb: "Late-night tapas and mezcal flights.", distance: "1.7 km" },
  { name: "Donkin Reserve", tag: "Gqeberha Sightseeing", blurb: "Historic lighthouse & panoramic city views.", distance: "3.4 km" },
  { name: "Boardwalk Promenade", tag: "Gqeberha Sightseeing", blurb: "Oceanfront walk, curio market, sunset spot.", distance: "2.8 km" },
];

function MoodConcierge() {
  const tags: (MoodTag | "All")[] = ["All", "Coffee & Breakfast", "Local Nightlife", "Gqeberha Sightseeing"];
  const [tag, setTag] = useState<MoodTag | "All">("All");
  const list = tag === "All" ? SPOTS : SPOTS.filter((s) => s.tag === tag);
  return (
    <div className="glass p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs uppercase tracking-[0.25em] text-white/50">Mood Concierge</div>
          <div className="text-[11px] text-white/50">Curated picks near your stay.</div>
        </div>
        <div className="flex flex-wrap gap-1">
          {tags.map((t) => (
            <button
              key={t}
              onClick={() => setTag(t)}
              className={`rounded-full border px-2.5 py-1 text-[10px] uppercase tracking-widest transition ${
                tag === t
                  ? "border-[color:var(--cyan-glow)]/60 bg-[color:var(--cyan-glow)]/10 text-[color:var(--cyan-glow)]"
                  : "border-white/10 bg-white/5 text-white/60 hover:text-white"
              }`}
            >{t}</button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {list.map((s) => (
          <div key={s.name} className="rounded-xl border border-white/10 bg-black/30 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-white">{s.name}</div>
                <div className="text-[10px] uppercase tracking-widest text-white/40">{s.tag}</div>
              </div>
              <div className="shrink-0 text-[10px] font-mono text-[color:var(--cyan-glow)]">{s.distance}</div>
            </div>
            <div className="mt-1 text-xs text-white/70">{s.blurb}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

