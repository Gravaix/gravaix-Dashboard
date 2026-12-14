"use client";

import { useEffect, useState, useTransition } from "react";
import { Bell, BellOff, Send } from "lucide-react";
import { pushAbmelden, pushArtenSpeichern, pushSpeichern, pushStand, pushTesten } from "@/app/(cockpit)/einstellungen/push-actions";

type Art = { wert: string; name: string };
type Zustand = "laden" | "geht-nicht" | "home-bildschirm" | "blockiert" | "aus" | "an";

function schluesselBytes(text: string) {
  const b64 = (text + "=".repeat((4 - (text.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const roh = atob(b64);
  return Uint8Array.from(roh, (z) => z.charCodeAt(0));
}

function geraetName() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iPad";
  if (/Android/.test(ua)) return "Android";
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const system = /Windows/.test(ua) ? "Windows" : /Macintosh/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
  return [browser, system && `(${system})`].filter(Boolean).join(" ");
}

/** Mitteilungen auf diesem Gerät ein- und ausschalten, Arten wählen, Probe schicken. */
export function PushSchalter({ schluessel, arten }: { schluessel: string; arten: readonly Art[] }) {
  const [zustand, setZustand] = useState<Zustand>("laden");
  const [abo, setAbo] = useState<PushSubscription | null>(null);
  const [gewaehlt, setGewaehlt] = useState<string[]>([]);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [laeuft, starten] = useTransition();

  useEffect(() => {
    let abbruch = false;
    (async () => {
      const unterstuetzt = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!unterstuetzt) {
        const ios = /iPhone|iPad/.test(navigator.userAgent);
        const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
        if (!abbruch) setZustand(ios && !standalone ? "home-bildschirm" : "geht-nicht");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      const vorhanden = await reg.pushManager.getSubscription();
      if (abbruch) return;
      if (Notification.permission === "denied") return setZustand("blockiert");
      if (!vorhanden) return setZustand("aus");
      // Gerät ist beim Browser angemeldet – beim Server auch? Sonst nachtragen.
      const stand = (await pushStand(vorhanden.endpoint)) ?? (await pushSpeichern(vorhanden.toJSON(), geraetName()));
      if (abbruch) return;
      setAbo(vorhanden);
      setGewaehlt("arten" in stand && stand.arten ? stand.arten : arten.map((a) => a.wert));
      setZustand("an");
    })().catch(() => !abbruch && setZustand("geht-nicht"));
    return () => {
      abbruch = true;
    };
  }, [arten]);

  const einschalten = () =>
    starten(async () => {
      setMeldung(null);
      try {
        const erlaubnis = await Notification.requestPermission();
        if (erlaubnis !== "granted") {
          setZustand(erlaubnis === "denied" ? "blockiert" : "aus");
          return;
        }
        const reg = await navigator.serviceWorker.ready;
        const neu = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: schluesselBytes(schluessel) });
        const r = await pushSpeichern(neu.toJSON(), geraetName());
        if ("fehler" in r) {
          setMeldung(r.fehler ?? null);
          return;
        }
        setAbo(neu);
        setGewaehlt(r.arten);
        setZustand("an");
      } catch {
        setMeldung("Einschalten hat nicht geklappt. Bitte Seite neu laden und nochmal versuchen.");
      }
    });

  const ausschalten = () =>
    starten(async () => {
      setMeldung(null);
      if (abo) {
        await pushAbmelden(abo.endpoint);
        await abo.unsubscribe().catch(() => {});
      }
      setAbo(null);
      setZustand("aus");
    });

  const testen = () =>
    starten(async () => {
      if (!abo) return;
      const r = await pushTesten(abo.endpoint);
      setMeldung("ok" in r ? "Probe geschickt – sie sollte gleich erscheinen." : (r.fehler ?? null));
    });

  const umschalten = (wert: string) => {
    if (!abo) return;
    const neu = gewaehlt.includes(wert) ? gewaehlt.filter((w) => w !== wert) : [...gewaehlt, wert];
    setGewaehlt(neu);
    starten(() => pushArtenSpeichern(abo.endpoint, neu));
  };

  const zeile = "flex min-h-11 items-center gap-3 pl-4 text-[17px]";
  const text = "trenner flex min-h-11 flex-1 items-center gap-2 border-border py-2.5 pr-4";

  if (zustand === "laden") return <li className="px-4 py-3 text-[15px] text-muted-foreground">Prüfe dieses Gerät …</li>;
  if (zustand === "home-bildschirm" || zustand === "geht-nicht" || zustand === "blockiert")
    return (
      <li className="px-4 py-3 text-[15px] text-muted-foreground">
        {zustand === "home-bildschirm" && (
          <>
            Am iPhone gehen Mitteilungen nur, wenn das Cockpit auf dem <b className="font-medium text-foreground">Home-Bildschirm</b> liegt: in Safari unten
            auf Teilen tippen → „Zum Home-Bildschirm“. Dann das Cockpit über das neue Symbol öffnen und hier einschalten.
          </>
        )}
        {zustand === "geht-nicht" && "Dieser Browser kann keine Mitteilungen empfangen."}
        {zustand === "blockiert" && "Mitteilungen sind für das Cockpit blockiert. Bitte in den Einstellungen des Geräts bzw. Browsers erlauben und die Seite neu laden."}
      </li>
    );

  return (
    <>
      <li>
        <button type="button" onClick={zustand === "an" ? ausschalten : einschalten} disabled={laeuft} className={`${zeile} w-full text-left disabled:opacity-60`}>
          {zustand === "an" ? <BellOff className="size-[22px] shrink-0 text-ton-rot" strokeWidth={1.9} /> : <Bell className="size-[22px] shrink-0 text-brand" strokeWidth={1.9} />}
          <span className={text}>
            <span className={`flex-1 ${zustand === "an" ? "text-ton-rot" : "text-brand"}`}>
              {zustand === "an" ? "Auf diesem Gerät ausschalten" : "Auf diesem Gerät einschalten"}
            </span>
          </span>
        </button>
      </li>
      {zustand === "an" && (
        <>
          {arten.map((a) => (
            <li key={a.wert}>
              <label className={`${zeile} cursor-pointer`}>
                <span className={text}>
                  <span className="flex-1">{a.name}</span>
                  <input
                    type="checkbox"
                    checked={gewaehlt.includes(a.wert)}
                    onChange={() => umschalten(a.wert)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden
                    className="relative h-[31px] w-[51px] shrink-0 rounded-full bg-muted-foreground/25 transition-colors peer-checked:bg-ton-gruen peer-focus-visible:ring-2 peer-focus-visible:ring-ring/50 after:absolute after:top-[2px] after:left-[2px] after:size-[27px] after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5"
                  />
                </span>
              </label>
            </li>
          ))}
          <li>
            <button type="button" onClick={testen} disabled={laeuft} className={`${zeile} w-full text-left disabled:opacity-60`}>
              <Send className="size-[22px] shrink-0 text-brand" strokeWidth={1.9} />
              <span className={text}>
                <span className="flex-1 text-brand">Probe-Mitteilung schicken</span>
              </span>
            </button>
          </li>
        </>
      )}
      {meldung && (
        <li role="status" className="px-4 py-2.5 text-[15px] text-muted-foreground">
          {meldung}
        </li>
      )}
    </>
  );
}
