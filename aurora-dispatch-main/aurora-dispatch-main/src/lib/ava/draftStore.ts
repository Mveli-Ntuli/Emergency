import { useEffect, useRef, useState, useCallback } from "react";
import type { Sector, Priority } from "@/lib/ava/parser";

export type SignatureStroke = { x: number; y: number }[];

export type DraftState = {
  sector: Sector;
  location: string;
  serviceType: string;
  priority: Priority;
  notes: string;
  transcript: string;
  checklist: { label: string; checked: boolean }[];
  signatureStrokes: SignatureStroke[];
  updatedAt: number;
};

export type CachedPdf = {
  name: string;
  dataUrl: string; // base64 PDF blob, survives reload
  createdAt: number;
  synced: boolean;
};

const DRAFT_PREFIX = "ava.draft.v1.";
const PDF_PREFIX = "ava.pdfcache.v1.";

const draftKey = (ref: string) => `${DRAFT_PREFIX}${ref.toUpperCase()}`;
const pdfKey = (ref: string) => `${PDF_PREFIX}${ref.toUpperCase()}`;

export function loadDraft(ref: string): DraftState | null {
  try {
    const raw = localStorage.getItem(draftKey(ref));
    return raw ? (JSON.parse(raw) as DraftState) : null;
  } catch {
    return null;
  }
}

export function saveDraft(ref: string, draft: DraftState) {
  try {
    localStorage.setItem(draftKey(ref), JSON.stringify({ ...draft, updatedAt: Date.now() }));
  } catch {}
}

export function clearDraft(ref: string) {
  try {
    localStorage.removeItem(draftKey(ref));
  } catch {}
}

export function loadCachedPdfs(ref: string): CachedPdf[] {
  try {
    const raw = localStorage.getItem(pdfKey(ref));
    return raw ? (JSON.parse(raw) as CachedPdf[]) : [];
  } catch {
    return [];
  }
}

export function cachePdf(ref: string, pdf: CachedPdf) {
  try {
    const list = loadCachedPdfs(ref);
    // cap to last 10
    const next = [pdf, ...list].slice(0, 10);
    localStorage.setItem(pdfKey(ref), JSON.stringify(next));
  } catch {}
}

export function markPdfSynced(ref: string, name: string) {
  try {
    const list = loadCachedPdfs(ref).map((p) => (p.name === name ? { ...p, synced: true } : p));
    localStorage.setItem(pdfKey(ref), JSON.stringify(list));
  } catch {}
}

export function clearSyncedPdfs(ref: string) {
  try {
    const list = loadCachedPdfs(ref).filter((p) => !p.synced);
    localStorage.setItem(pdfKey(ref), JSON.stringify(list));
  } catch {}
}

/**
 * Auto-persist any serializable value under a namespaced key.
 * Debounced 250ms so rapid input doesn't hammer localStorage.
 */
export function useAutoPersist<T>(ref: string, value: T, enabled = true) {
  const timer = useRef<number | null>(null);
  useEffect(() => {
    if (!enabled) return;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      try {
        localStorage.setItem(draftKey(ref), JSON.stringify({ ...(value as any), updatedAt: Date.now() }));
      } catch {}
    }, 250);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [ref, value, enabled]);
}

/** Hook: returns any existing draft for this user reference, plus a "dismiss" action. */
export function useDraftRestore(ref: string) {
  const [pending, setPending] = useState<DraftState | null>(null);
  useEffect(() => {
    setPending(loadDraft(ref));
  }, [ref]);
  const dismiss = useCallback(() => {
    clearDraft(ref);
    setPending(null);
  }, [ref]);
  const accept = useCallback(() => {
    setPending(null);
  }, []);
  return { pending, dismiss, accept };
}
