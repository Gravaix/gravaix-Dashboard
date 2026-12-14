// Sendungsnummern, Ankunftstag und Stand aus dem Text einer Mail lesen.
// Reine Textauswertung ohne Datenbank und ohne Netz – dadurch leicht zu testen
// (scripts/sendung-test.ts). Bei den Paketdiensten wird nichts abgefragt.

export type Dienst = "DHL" | "DPD" | "GLS" | "HERMES" | "UPS" | "FEDEX" | "AMAZON" | "SONSTIGE";
export type Status = "ANGEKUENDIGT" | "UNTERWEGS" | "HEUTE" | "ABHOLBEREIT" | "PROBLEM" | "ZUGESTELLT";

export type Fund = { dienst: Dienst; nummer: string; link?: string };

export const DIENST_NAME: Record<Dienst, string> = {
  DHL: "DHL",
  DPD: "DPD",
  GLS: "GLS",
  HERMES: "Hermes",
  UPS: "UPS",
  FEDEX: "FedEx",
  AMAZON: "Amazon",
  SONSTIGE: "Paketdienst",
};

/** Gültige Form der Nummer je Dienst – schützt vor Bestell- und Kundennummern. */
const FORM: Record<Dienst, RegExp> = {
  DHL: /^(\d{12}|\d{14}|\d{16}|\d{20}|00\d{18}|JJD\d{16,22}|JV[A-Z]{2}\d{10,20}|[A-Z]{2}\d{9}[A-Z]{2})$/,
  DPD: /^\d{14}$/,
  GLS: /^(\d{11,12}|[A-Z0-9]{8})$/,
  HERMES: /^(\d{14}|\d{16}|\d{20}|H\d{19})$/,
  UPS: /^1Z[0-9A-Z]{16}$/,
  FEDEX: /^(\d{12}|\d{15}|\d{20})$/,
  AMAZON: /^TBA\d{9,15}$/,
  SONSTIGE: /^[A-Z0-9]{8,30}$/,
};

/** Tracking-Links der Dienste: Domain und wo die Nummer steht. */
const LINKS: { dienst: Dienst; domain: RegExp; nummer: RegExp[] }[] = [
  {
    dienst: "DHL",
    domain: /(^|\.)dhl\.(de|com)$/,
    nummer: [/[?&#](?:piececode|idc|tracking-id|trackingnumber|shipmentnumber|AWB|tracking_number|submit)=([A-Z0-9]{9,35})/i, /\/(?:sendungsverfolgung|tracking|track)\/([A-Z0-9]{12,35})(?:[/?#]|$)/i],
  },
  { dienst: "DPD", domain: /(^|\.)dpd\.(de|com|co\.uk)$/, nummer: [/\/parcel\/(\d{14})/i, /[?&](?:parcelno|parcelNumber|pknr|query)=(\d{14})/i] },
  { dienst: "GLS", domain: /(^|\.)(gls-pakete\.de|gls-group\.(eu|com)|gls-group\.de)$/, nummer: [/[?&](?:match|txtAction|parcelno|trackingNumber)=([A-Z0-9]{8,12})/i, /\/track\/([A-Z0-9]{8,12})(?:[/?#]|$)/i] },
  {
    dienst: "HERMES",
    domain: /(^|\.)(myhermes\.de|hermesworld\.com|hermes-europe\.\w+)$/,
    nummer: [/sendungsinformation\/?#?([A-Z0-9]{14,20})/i, /[?&](?:trackingId|TrackID|shipmentId|sendungsnummer)=([A-Z0-9]{14,20})/i],
  },
  { dienst: "UPS", domain: /(^|\.)ups\.com$/, nummer: [/[?&](?:tracknum|InquiryNumber1|trackNums|loc=[^&]*&tracknum)=(1Z[0-9A-Z]{16})/i, /(1Z[0-9A-Z]{16})/i] },
  { dienst: "FEDEX", domain: /(^|\.)fedex\.com$/, nummer: [/[?&](?:trknbr|tracknumbers|trackingnumber)=(\d{12,20})/i] },
];

/** Hinweise im Text oder Absender, welcher Dienst gemeint ist. */
const DIENST_HINWEIS: [Dienst, RegExp][] = [
  ["DHL", /\b(dhl|deutsche post)\b/i],
  ["DPD", /\bdpd\b/i],
  ["GLS", /\bgls\b/i],
  ["HERMES", /\bhermes\b/i],
  ["UPS", /\bups\b/i],
  ["FEDEX", /\b(fedex|tnt)\b/i],
  ["AMAZON", /\bamazon\b/i],
];

/** Nummer nach Form einem Dienst zuordnen, wenn sie eindeutig ist. */
function dienstNachForm(nummer: string): Dienst | undefined {
  if (FORM.UPS.test(nummer)) return "UPS";
  if (FORM.AMAZON.test(nummer)) return "AMAZON";
  if (/^(JJD|JV[A-Z]{2})/.test(nummer) || /^00340\d{15}$/.test(nummer) || /^[A-Z]{2}\d{9}DE$/.test(nummer)) return "DHL";
  if (/^H\d{19}$/.test(nummer)) return "HERMES";
  return undefined;
}

export function nummerPasst(dienst: Dienst, nummer: string) {
  return FORM[dienst].test(nummer);
}

/** Link zum Paketdienst, falls die Mail keinen hatte. */
export function trackingLink(dienst: Dienst, nummer: string): string | null {
  const n = encodeURIComponent(nummer);
  switch (dienst) {
    case "DHL":
      return `https://www.dhl.de/de/privatkunden/dhl-sendungsverfolgung.html?piececode=${n}`;
    case "DPD":
      return `https://tracking.dpd.de/status/de_DE/parcel/${n}`;
    case "GLS":
      return `https://gls-group.com/DE/de/paketverfolgung?match=${n}`;
    case "HERMES":
      return `https://www.myhermes.de/empfangen/sendungsverfolgung/sendungsinformation#${n}`;
    case "UPS":
      return `https://www.ups.com/track?loc=de_DE&tracknum=${n}`;
    case "FEDEX":
      return `https://www.fedex.com/fedextrack/?trknbr=${n}`;
    default:
      return null;
  }
}

function urlsAus(text: string, html: string) {
  const urls = new Set<string>();
  for (const m of html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)) urls.add(m[1].replace(/&amp;/g, "&"));
  for (const m of text.matchAll(/https?:\/\/[^\s<>"')\]]+/gi)) urls.add(m[0]);
  return [...urls];
}

/** Beschriftete Nummern wie „Sendungsnummer: 00340434…“ */
const BESCHRIFTUNG =
  /(?:sendungs-?\s?(?:nummer|nr\.?)|sendungs-?id|tracking-?\s?(?:nummer|nr\.?|number|id|code)|paket-?\s?(?:nummer|nr\.?|schein-?nummer)|paketverfolgungs-?nummer|sendungsverfolgungs-?nummer|trackingnummer|track(?:ing)?\s?#|shipment\s(?:number|id)|parcel\s(?:number|no\.?))\s*(?:lautet)?\s*[:#]?\s*\n?\s*([A-Z0-9][A-Z0-9 ]{7,34}[A-Z0-9])/gi;

/** Alle Sendungen einer Mail (höchstens 5). `kontext` = Absender und Betreff, hilft beim Dienst. */
export function sendungenFinden(text: string, html = "", kontext = ""): Fund[] {
  const funde = new Map<string, Fund>();
  const hinzu = (f: Fund) => {
    const key = `${f.dienst}:${f.nummer}`;
    if (!funde.has(key)) funde.set(key, f);
  };

  // 1. Tracking-Links der Paketdienste
  for (const url of urlsAus(text, html)) {
    let u: URL;
    try {
      u = new URL(url);
    } catch {
      continue;
    }
    const host = u.hostname.toLowerCase();
    for (const l of LINKS) {
      if (!l.domain.test(host)) continue;
      const ganz = decodeURIComponent(u.pathname + u.search + u.hash);
      for (const r of l.nummer) {
        const m = ganz.match(r);
        const nummer = m?.[1]?.toUpperCase();
        if (nummer && nummerPasst(l.dienst, nummer)) {
          hinzu({ dienst: l.dienst, nummer, link: url.slice(0, 500) });
          break;
        }
      }
    }
    // Amazon: Lieferungen von Amazon Logistics (TBA…) stehen im Link oder Text
    if (/(^|\.)amazon\.(de|com)$/.test(host)) {
      const m = (u.pathname + u.search).match(/(TBA\d{9,15})/i);
      if (m) hinzu({ dienst: "AMAZON", nummer: m[1].toUpperCase(), link: url.slice(0, 500) });
    }
  }

  // 2. Beschriftete Nummern im Text
  const alles = `${kontext}\n${text}`;
  const hinweis = DIENST_HINWEIS.find(([, r]) => r.test(alles))?.[0];
  for (const m of text.matchAll(BESCHRIFTUNG)) {
    // „0034 0434 1612 …“ ist eine Nummer mit Leerzeichen, „00340434… Zustellung am“ nicht:
    // von der längsten Folge an kürzen, bis eine gültige Nummer übrig bleibt.
    const teile = m[1].toUpperCase().split(/\s+/);
    for (let k = teile.length; k >= 1; k--) {
      const nummer = teile.slice(0, k).join("");
      if (!/^[A-Z0-9]+$/.test(nummer) || (/^\d+$/.test(nummer) && nummer.length < 11)) continue;
      const dienst = dienstNachForm(nummer) ?? (hinweis && nummerPasst(hinweis, nummer) ? hinweis : undefined);
      if (dienst) {
        hinzu({ dienst, nummer });
        break;
      }
      if (k === 1 && nummerPasst("SONSTIGE", nummer) && /\d{6,}/.test(nummer)) hinzu({ dienst: "SONSTIGE", nummer });
    }
  }

  // 3. Unverwechselbare Nummern ohne Beschriftung (UPS 1Z…, Amazon TBA…)
  for (const m of text.matchAll(/\b(1Z[0-9A-Z]{16}|TBA\d{9,15})\b/g)) {
    const dienst = dienstNachForm(m[1]);
    if (dienst) hinzu({ dienst, nummer: m[1] });
  }

  // Gleiche Nummer mit Link und ohne: die mit Link behalten; „SONSTIGE“ weg, wenn ein Dienst sie kennt
  const liste = [...funde.values()];
  return liste
    .filter((f) => f.dienst !== "SONSTIGE" || !liste.some((g) => g.dienst !== "SONSTIGE" && g.nummer === f.nummer))
    .slice(0, 5);
}

// ---------------------------------------------------------------------------
// Ankunftstag

const MONATE = ["januar", "februar", "märz", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "dezember"];
const MONAT_KURZ = ["jan", "feb", "mär", "apr", "mai", "jun", "jul", "aug", "sep", "okt", "nov", "dez"];
const WOCHENTAGE = ["sonntag", "montag", "dienstag", "mittwoch", "donnerstag", "freitag", "samstag"];

/** Tag als „YYYY-MM-DD“ (Kalendertag in Berlin). */
export function berlinTag(d: Date) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(d);
}

function plusTage(tag: string, n: number) {
  const d = new Date(`${tag}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function tagAus(jahr: number, monat: number, tag: number) {
  const d = new Date(Date.UTC(jahr, monat - 1, tag, 12));
  if (d.getUTCMonth() !== monat - 1 || d.getUTCDate() !== tag) return null;
  return d.toISOString().slice(0, 10);
}

/** Jahr ergänzen: der Termin liegt kurz vor oder nach dem Mail-Datum. */
function mitJahr(monat: number, tag: number, bezug: string) {
  const jahr = Number(bezug.slice(0, 4));
  for (const j of [jahr, jahr + 1, jahr - 1]) {
    const t = tagAus(j, monat, tag);
    if (!t) return null;
    const abstand = (Date.parse(t) - Date.parse(bezug)) / 86_400_000;
    if (abstand >= -20 && abstand <= 200) return t;
  }
  return null;
}

/** Erstes Datum in einem Textstück, relativ zum Tag der Mail. */
function datumIn(stueck: string, bezug: string): string | null {
  const s = stueck.toLowerCase();
  const kandidaten: { pos: number; tag: string | null }[] = [];

  for (const m of s.matchAll(/\b(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})?(?!\d)/g)) {
    const t = m[3] ? tagAus(m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]), Number(m[2]), Number(m[1])) : mitJahr(Number(m[2]), Number(m[1]), bezug);
    kandidaten.push({ pos: m.index!, tag: t });
  }
  for (const m of s.matchAll(/\b(\d{1,2})\.?\s+(januar|februar|märz|maerz|april|mai|juni|juli|august|september|oktober|november|dezember|jan|feb|mär|apr|jun|jul|aug|sep|sept|okt|nov|dez)\.?(?:\s+(\d{4}))?/g)) {
    const name = m[2].replace("maerz", "märz").replace("sept", "sep");
    let monat = MONATE.indexOf(name) + 1 || MONAT_KURZ.indexOf(name) + 1;
    if (!monat) monat = MONAT_KURZ.indexOf(name.slice(0, 3)) + 1;
    const t = m[3] ? tagAus(Number(m[3]), monat, Number(m[1])) : mitJahr(monat, Number(m[1]), bezug);
    kandidaten.push({ pos: m.index!, tag: t });
  }
  for (const m of s.matchAll(/\b(übermorgen|morgen|heute)\b/g)) {
    kandidaten.push({ pos: m.index!, tag: plusTage(bezug, m[1] === "heute" ? 0 : m[1] === "morgen" ? 1 : 2) });
  }
  for (const m of s.matchAll(/\b(sonntag|montag|dienstag|mittwoch|donnerstag|freitag|samstag)\b/g)) {
    // Steht direkt ein Datum dahinter („Mittwoch, 16.12.“), gewinnt das Datum (kommt gleich danach)
    const heute = new Date(`${bezug}T12:00:00Z`).getUTCDay();
    const ziel = WOCHENTAGE.indexOf(m[1]);
    kandidaten.push({ pos: m.index! + 0.5, tag: plusTage(bezug, (ziel - heute + 7) % 7) });
  }
  kandidaten.sort((a, b) => a.pos - b.pos);
  // Wochentag + Datum direkt dahinter → das Datum nehmen
  for (let i = 0; i < kandidaten.length; i++) {
    const k = kandidaten[i];
    const naechstes = kandidaten[i + 1];
    if (!Number.isInteger(k.pos) && naechstes && naechstes.pos - k.pos < 16 && naechstes.tag) return naechstes.tag;
    if (k.tag) return k.tag;
  }
  return null;
}

/** Wörter, nach denen ein Liefertermin steht. */
const TERMIN_WORT =
  /(voraussichtlich|zustellung|zugestellt|liefertermin|lieferdatum|lieferung (?:am|erfolgt|erwartet|voraussichtlich|zwischen)|lieferzeitraum|zustelltag|zustellzeitraum|ankunft|ankommen|kommt (?:am|heute|morgen)|erhalten sie (?:ihr|die)|erwartete lieferung|geliefert|estimated delivery|arriving|wird (?:dir |ihnen )?(?:am|heute|morgen))/gi;

/** Voraussichtlicher Ankunftstag (und ggf. Ende des Zeitfensters) aus dem Mailtext. */
export function ankunftFinden(text: string, maildatum: Date): { ankunft: string; bis?: string } | null {
  const bezug = berlinTag(maildatum);
  const flach = text.replace(/\s+/g, " ");
  for (const m of flach.matchAll(TERMIN_WORT)) {
    // „Zustellung“ in „Zustellung an Packstation“ o. Ä. ohne Datum überspringen – nur das Fenster danach zählt
    const fenster = flach.slice(m.index!, m.index! + 130);
    const tag = datumIn(fenster, bezug);
    if (!tag) continue;
    // Zeitfenster „zwischen 16.12. und 18.12.“ / „16.–18. Dezember“
    let bis: string | undefined;
    const rest = fenster.toLowerCase();
    const zw = rest.match(/(?:zwischen|vom)\s.{0,40}?\s(?:und|bis)\s(.{0,30})/) ?? rest.match(/\d\.?\s?[-–]\s?(\d{1,2}\.\s?(?:\d{1,2}\.|[a-zä]+).{0,8})/);
    if (zw) {
      const zweiter = datumIn(zw[1], bezug);
      if (zweiter && zweiter > tag) bis = zweiter;
    }
    return { ankunft: tag, bis };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Stand

const STATUS_REGELN: [Status, RegExp][] = [
  [
    "PROBLEM",
    /(konnte(?:n)? (?:leider )?nicht zugestellt|nicht zustellbar|zustellversuch|zustellung (?:ist )?(?:leider )?nicht möglich|verzögert sich|verzögerung|rücksendung an den absender|adresse (?:ist )?(?:unvollständig|fehlerhaft)|beschädigt|delivery exception|could not be delivered)/i,
  ],
  [
    "ABHOLBEREIT",
    /(abholbereit|zur abholung bereit|liegt .{0,60}(?:zur abholung|für sie bereit|bereit)|kann .{0,60}abgeholt werden|abholen in|in der (?:filiale|packstation|postfiliale) (?:eingetroffen|hinterlegt|bereit)|ready for pickup)/i,
  ],
  [
    "ZUGESTELLT",
    /((?:wurde|ist|wurden|sind) (?:heute |gerade |soeben |erfolgreich |am \S+ )*(?:zugestellt|geliefert|abgegeben|übergeben worden)|erfolgreich zugestellt|zugestellt am|paket ist da|wurde beim nachbarn|in ihren briefkasten gelegt|ablageort|has been delivered|was delivered)/i,
  ],
  [
    "HEUTE",
    /(heute .{0,40}(?:zugestellt|geliefert|zustell|bei (?:dir|ihnen))|kommt heute|zustellung heute|wird heute|in zustellung|ist in der zustellung|zur zustellung (?:geladen|unterwegs)|im zustellfahrzeug|auf dem weg zu (?:dir|ihnen)|out for delivery|arriving today)/i,
  ],
  [
    "UNTERWEGS",
    /(versandt|verschickt|versendet|unterwegs|übergeben an|an .{0,30}übergeben|übergeben wurde|auf dem weg|hat das (?:lager|paketzentrum)|im paketzentrum|bearbeitet|shipped|on its way|in transit)/i,
  ],
];

/** Stand aus Betreff und Text. Ohne Treffer: angekündigt (z. B. „Sendungsdaten übermittelt“). */
export function statusFinden(betreff: string, text: string): Status {
  const t = `${betreff}\n${text.slice(0, 4000)}`;
  // „wird zugestellt“ ist keine Zustellung
  const ohneZukunft = t.replace(/wird (?:dir |ihnen )?(?:\S+ ){0,4}zugestellt/gi, "kommt");
  for (const [status, r] of STATUS_REGELN) if (r.test(status === "ZUGESTELLT" ? ohneZukunft : t)) return status;
  return "ANGEKUENDIGT";
}

/** Reihenfolge, damit eine ältere Mail einen späteren Stand nicht zurückdreht. */
export const STATUS_STUFE: Record<Status, number> = { ANGEKUENDIGT: 0, UNTERWEGS: 1, PROBLEM: 2, HEUTE: 3, ABHOLBEREIT: 4, ZUGESTELLT: 5 };

/** Bei Mails der Paketdienste selbst: der Shop steht oft im Text („Ihr Paket von Makito“). */
export function absenderAusText(text: string): string | null {
  const m = text.match(/(?:paket|sendung|lieferung|bestellung)\s+(?:von|vom absender)\s*:?\s+([A-ZÄÖÜ0-9][\wÄÖÜäöüß&.\- ]{1,40}?)(?=\s+(?:ist|wird|kommt|wurde|hat|befindet|kann|liegt|steht|am|an|mit)\b|[.,!\n]|$)/i);
  return m ? m[1].trim() : null;
}

/** Ist die Mail von einem Paketdienst (nicht vom Shop)? */
export function vonPaketdienst(absender: string) {
  return /(dhl|deutschepost|dpd|gls|hermes|ups\.com|fedex|myhermes|paket\.de)/i.test(absender);
}

/** Für von Hand eingetragene Nummern: Dienst nach Form raten (sonst „SONSTIGE“). */
export function dienstRaten(nummer: string): Dienst {
  const n = nummer.replace(/\s+/g, "").toUpperCase();
  const sicher = dienstNachForm(n);
  if (sicher) return sicher;
  if (/^\d{14}$/.test(n)) return "DPD";
  if (FORM.DHL.test(n)) return "DHL";
  if (FORM.GLS.test(n)) return "GLS";
  return "SONSTIGE";
}

/** Was eine Mail für den Verlauf bedeutet, wenn kein eigener Satz gefunden wird. */
const STANDARD_SATZ: Record<Status, string> = {
  ANGEKUENDIGT: "Sendung angekündigt",
  UNTERWEGS: "Paket ist unterwegs",
  HEUTE: "Paket wird heute zugestellt",
  ABHOLBEREIT: "Paket liegt zur Abholung bereit",
  PROBLEM: "Problem bei der Zustellung",
  ZUGESTELLT: "Paket wurde zugestellt",
};

const UNTERWEGS_SATZ = /(versandt|verschickt|unterwegs|auf dem weg|übergeben|übernommen|im paketzentrum|bearbeitet|in zustellung|zustellfahrzeug|sendungsdaten|elektronisch angekündigt|übermittelt|shipped|in transit)/i;

/**
 * Ein Satz aus der Mail für den Verlauf, z. B. „Ihr Paket wurde durch GLS übernommen.“
 * Sucht im Text die erste Zeile/den ersten Satz, der zum Stand passt; sonst ein Standardsatz.
 */
export function ereignisSatz(betreff: string, text: string, status: Status) {
  const regel = STATUS_REGELN.find(([s]) => s === status)?.[1] ?? UNTERWEGS_SATZ;
  const saetze = text
    .slice(0, 6000)
    .split(/\n+|(?<=[.!?])\s+/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length >= 12 && s.length <= 180 && !/https?:\/\/|@|\[|unsubscribe|abmelden|datenschutz|impressum/i.test(s));
  const passend = saetze.find((s) => regel.test(s)) ?? (status === "ANGEKUENDIGT" || status === "UNTERWEGS" ? saetze.find((s) => UNTERWEGS_SATZ.test(s)) : undefined);
  if (passend) return passend.length > 140 ? `${passend.slice(0, 139)}…` : passend;
  const b = betreff.replace(/^(re|aw|fwd?|wg):\s*/i, "").trim();
  return b && regel.test(b) ? b.slice(0, 140) : STANDARD_SATZ[status];
}

/** „Relaxdays Support“ → „Relaxdays“, „Kaufland Marktplatz“ → „Kaufland“, „Shop XY via Amazon“ → „Shop XY“. */
export function namenSaeubern(name: string) {
  let n = name.replace(/["“”„]/g, "").replace(/\s+/g, " ").trim();
  n = n.replace(/\s+(?:via|über|\||–|-)\s+.*$/i, "");
  const weg = /\s+(?:support|kundenservice|kundendienst|customer service|customer care|service|team|marktplatz|marketplace|versand|shipping|info|newsletter|no-?reply|benachrichtigung|notification|online-?shop|shop)$/i;
  for (let i = 0; i < 3 && weg.test(n); i++) n = n.replace(weg, "");
  n = n.replace(/^(?:ihr|dein|your)\s+/i, "").trim();
  return n.length >= 2 ? n : name.trim();
}

export type Partei = { name: string; adresse?: string };

/** Adresse aus bis zu drei Zeilen nach dem Namen: Straße + PLZ/Ort, ggf. Land. */
function adresseAb(zeilen: string[], start: number) {
  const teile: string[] = [];
  for (let i = start; i < Math.min(zeilen.length, start + 3); i++) {
    const z = zeilen[i];
    if (!z || /:\s*$|^(?:absender|empfänger|versender|lieferadresse|zustelladresse)/i.test(z)) break;
    teile.push(z);
    if (/\b\d{5}\b/.test(z)) return teile.join(", ").slice(0, 120);
  }
  return undefined;
}

function parteiNach(text: string, label: RegExp): Partei | undefined {
  const zeilen = text.slice(0, 6000).split(/\n/).map((z) => z.replace(/\s+/g, " ").trim()).filter(Boolean);
  for (let i = 0; i < zeilen.length; i++) {
    const m = zeilen[i].match(label);
    if (!m) continue;
    const rest = zeilen[i].slice(m.index! + m[0].length).replace(/^[:\s]+/, "").trim();
    const nameIdx = rest ? i : i + 1;
    const name = rest || zeilen[i + 1];
    if (!name || name.length > 60 || /https?:|@|\d{5}/.test(name)) continue;
    return { name, adresse: adresseAb(zeilen, nameIdx + 1) };
  }
  return undefined;
}

/** Absender und Empfänger, wenn die Mail sie ausdrücklich nennt („Absender: …“, „Lieferadresse: …“). */
export function parteienFinden(text: string): { absender?: Partei; empfaenger?: Partei } {
  return {
    absender: parteiNach(text, /^(?:absender|versender|sender|shipper)\b\s*:?/i),
    empfaenger: parteiNach(text, /^(?:empfänger|lieferadresse|zustelladresse|lieferanschrift|versandadresse|recipient|ship to)\b\s*:?/i),
  };
}
