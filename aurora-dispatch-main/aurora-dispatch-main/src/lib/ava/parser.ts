export type Sector = "hotel" | "landlord" | "restaurant";
export type Priority = "routine" | "urgent" | "immediate";

export type ParsedFields = {
  location?: string;
  serviceType?: string;
  priority?: Priority;
};

const SERVICE_MAP: { keywords: string[]; label: string; priority?: Priority }[] = [
  { keywords: ["leak", "plumbing", "burst", "flood"], label: "Plumbing", priority: "urgent" },
  { keywords: ["clean", "sanitation", "hygiene"], label: "Cleaning", priority: "routine" },
  { keywords: ["electric", "power", "wiring", "outlet", "sparking"], label: "Electrical", priority: "urgent" },
  { keywords: ["fridge", "grease", "kitchen", "cold chain"], label: "Kitchen Ops", priority: "urgent" },
  { keywords: ["crack", "structural", "wall", "roof", "ceiling"], label: "Structural", priority: "urgent" },
  { keywords: ["ac", "aircon", "hvac", "heating"], label: "HVAC", priority: "routine" },
  { keywords: ["gas leak", "smoke", "fire hazard", "flooding"], label: "Life-Safety Hazard", priority: "immediate" },
  { keywords: ["injury", "bleeding", "collapse", "trapped"], label: "Guest Injury", priority: "immediate" },
  { keywords: ["pest", "infestation", "rodent", "cockroach"], label: "Pest Control", priority: "urgent" },
];

const PRIORITY_MAP: { keywords: string[]; value: Priority }[] = [
  { keywords: ["immediate threat", "life threat", "critical", "code red", "evacuate"], value: "immediate" },
  { keywords: ["urgent", "high priority", "priority high", "asap", "emergency"], value: "urgent" },
  { keywords: ["routine", "low priority", "non-urgent", "when convenient"], value: "routine" },
];

export function parseTranscript(text: string): ParsedFields {
  const t = text.toLowerCase();
  const out: ParsedFields = {};

  const roomMatch = text.match(/\b(?:room|suite|unit|apartment|apt|table)\s+([a-z]?\d{1,4}[a-z]?)/i);
  if (roomMatch) out.location = `${capitalize(roomMatch[0].split(/\s+/)[0])} ${roomMatch[1].toUpperCase()}`;
  else {
    const addr = text.match(/\b\d{1,4}\s+[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)*\s+(?:Road|Street|Avenue|Drive|Lane|Rd|St|Ave)\b/);
    if (addr) out.location = addr[0];
  }

  for (const s of SERVICE_MAP) {
    if (s.keywords.some((k) => t.includes(k))) {
      out.serviceType = s.label;
      if (s.priority && !out.priority) out.priority = s.priority;
      break;
    }
  }

  for (const p of PRIORITY_MAP) {
    if (p.keywords.some((k) => t.includes(k))) {
      out.priority = p.value;
      break;
    }
  }

  return out;
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}
