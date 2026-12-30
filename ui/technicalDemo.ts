import type { Translate } from "./identity";

export type Entry = {
  value: string;
  unit: string;
  group: number;
  name: [string, string];
  level: number;
  pinned?: boolean;
  direct?: boolean;
  excluded?: boolean;
  locked?: boolean;
  verified?: boolean;
  source?: string;
  confidence?: number;
  reason?: string;
  unlockReason?: string;
};
export type Sheet = Record<string, Entry>;
export type Revision = { sheet: Sheet; note: string };
const sessions = new Map<string, Revision[]>();
export function technical(
  key: string,
  speaker: boolean,
  ohms: string,
): Revision[] {
  const saved = sessions.get(key);
  if (saved) return saved;
  const sheet: Sheet = {};
  function add(
    id: string,
    group: number,
    name: Entry["name"],
    value: string,
    unit: string,
    level: number,
    pinned = false,
  ) {
    sheet[id] = { group, name, value, unit, level, pinned };
  }
  if (speaker) {
    add("spl", 0, ["SPL maximal", "Maximum SPL"], "129", "dB SPL", 0, true);
    add("coverage", 0, ["Couverture", "Coverage"], "100", "°", 1, true);
    add("low", 0, ["Fréquence basse", "Lower frequency"], "60", "Hz", 0);
    add("high", 0, ["Fréquence haute", "Upper frequency"], "20000", "Hz", 0);
    add("span", 0, ["Largeur de bande", "Bandwidth"], "", "Hz", 1);
    add("sensitivity", 0, ["Sensibilité", "Sensitivity"], "", "dB", 1);
  }
  add(
    "impedance",
    1,
    ["Impédance", "Impedance"],
    ohms,
    "Ω",
    speaker ? 0 : 2,
    speaker,
  );
  if (speaker) {
    Object.assign(sheet.impedance, {
      source: "X8 · PDF · p. 3",
      verified: true,
      confidence: 3,
    });
    add(
      "active",
      1,
      ["Amplification intégrée", "Built-in amplifier"],
      "no",
      "",
      1,
    );
    add("angle", 2, ["Angle de retour", "Monitor angle"], "35", "°", 2);
    sheet.angle.direct = true;
    add("port", 3, ["Connecteur", "Connector"], "2", "SpeakON", 1);
    add("legacy", 5, ["Ancien montage", "Previous mounting"], "0", "°", 2);
  }
  add("finish", 4, ["Finition", "Finish"], "", "", 2);
  return speaker
    ? [
        {
          sheet: { ...sheet, spl: { ...sheet.spl, value: "126" } },
          note: "PDF · V1",
        },
        { sheet, note: "PDF · V2" },
      ]
    : [{ sheet, note: "V1" }];
}
export function storeTechnical(
  key: string,
  revisions: Revision[],
  sheet: Sheet,
  note: string,
) {
  if (JSON.stringify(sheet) !== JSON.stringify(revisions.at(-1)!.sheet))
    sessions.set(key, [...revisions, { sheet, note }]);
}
export function span(s: Sheet) {
  const { low, high } = s;
  if (
    !low?.value ||
    !high?.value ||
    low.excluded ||
    high.excluded ||
    +low.value > +high.value
  )
    return "";
  return String(+(+high.value - +low.value).toPrecision(12));
}
export function effective(id: string, s: Sheet) {
  return s[id].value || (id === "span" ? span(s) : "");
}
export function formatted(id: string, s: Sheet, t: Translate, kilo = false) {
  const v = effective(id, s),
    e = s[id];
  if (!v) return "—";
  if (id === "active") return v === "yes" ? t("Oui", "Yes") : t("Non", "No");
  if (!e.unit) return v;
  const scale = kilo && e.unit === "Hz";
  return (
    (+v / (scale ? 1000 : 1)).toLocaleString(t("fr", "en"), {
      maximumSignificantDigits: 12,
    }) +
    " " +
    (scale ? "kHz" : e.unit)
  );
}
export function applicable(e: Entry) {
  return !e.excluded && e.group !== 5;
}
export function invalidTech(s: Sheet) {
  return (
    Object.entries(s).some(
      ([id, e]) =>
        applicable(e) &&
        e.unit &&
        e.value &&
        (!Number.isFinite(+e.value) ||
          +e.value < 0 ||
          (e.group === 3 && !Number.isInteger(+e.value)) ||
          (e.unit === "°" && +e.value > 360)),
    ) ||
    !!(
      s.low?.value &&
      s.high?.value &&
      !s.low.excluded &&
      !s.high.excluded &&
      +s.low.value > +s.high.value
    )
  );
}

export { sessions as demoStore };
