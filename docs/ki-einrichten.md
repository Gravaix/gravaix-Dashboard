# KI einrichten: Claude für Anfragen und Mail-Sortierung

Der Worker kann neue Mails von **Claude** (Anthropic) lesen lassen. Claude erkennt, ob es
eine Kundenanfrage ist, und liest Produkt, Menge, Gravur und Deadline heraus. Im Cockpit
stehen die Anfragen dann unter **Mails → Anfragen (KI)**. Von dort legst du mit einem Klick
einen Auftrag an, der schon vorausgefüllt ist.

Außerdem **sortiert** Claude den Posteingang: Für jede neue Mail wählt es den passenden
Ordner (Kunden, Lieferanten, Versand, Rechnungen, Tools & Abos, Werbung …). Verschoben wird
nur, wenn Claude sich sicher ist – sonst bleibt die Mail im Posteingang. Mehr dazu in
`docs/mails.md` unter „In welcher Reihenfolge sortiert wird“.

Was die KI **nicht** tut:
- keine Mails senden (auch keine Entwürfe, der Worker hat gar keinen Sende-Zugang)
- keine Mails löschen (verschieben ja, jede Verschiebung lässt sich unter Mail-Regeln
  zurücknehmen)
- keine Aufträge selbst anlegen, das machst du

Gespeichert wird im Cockpit nur das Ergebnis (z. B. „50 Kugelschreiber, bis 15.03.“),
nicht der Mailtext.

Welche Mails geprüft werden: neue Mails der letzten 3 Tage im **Posteingang** und in
**„1 Kunden & Anfragen“**. Ausgelassen werden eigene Mails, Newsletter und Verteiler.
Automatische Mails („noreply“, Systemmails) aus dem Posteingang prüft Claude nur, um sie
einzusortieren – sie erscheinen nicht in der Anfragen-Liste. Mails, die schon per
Mail-Regel einsortiert wurden (z. B. Lieferanten), sind nicht mehr im Posteingang und
kosten nichts.

## 1. Anthropic-Konto anlegen (am Mac, im Browser)

Das ist **nicht** dein Claude-Abo, sondern ein eigenes Konto für Programme (API),
abgerechnet nach Verbrauch.

1. <https://console.anthropic.com> öffnen und mit `info@gravaix.de` registrieren.
2. Als Organisation „Gravaix Lasermanufaktur“ eintragen.
3. Unter **Settings → Billing** eine Zahlungsart hinterlegen und **10 $ Guthaben** kaufen.
   Automatisches Nachladen („Auto-reload“) erst mal **aus** lassen. Ist das Guthaben
   leer, stoppt die KI einfach, es entstehen keine Überraschungskosten.
4. Unter **Settings → Limits** ein Monatslimit setzen, z. B. **20 $**.

## 2. Datenschutz (einmalig)

- Der **Auftragsverarbeitungsvertrag** (AVV, englisch „Data Processing Addendum“) ist in
  Anthropics Geschäftsbedingungen für die API enthalten. Speichere dir eine Kopie als PDF
  für deine Unterlagen. Du findest ihn über die Links zu den „Commercial Terms“ im
  Konto bzw. unter <https://www.anthropic.com/legal>.
- Daten aus der API nutzt Anthropic **nicht zum Training**.
- In die **Datenschutzerklärung** auf gravaix.de (Onepage) einen Absatz einfügen.
  Vorschlag (bitte von deinem Steuerberater oder Datenschutz-Ansprechpartner kurz prüfen lassen):

  > **Einsatz von KI bei der Bearbeitung von Anfragen**
  > Um Anfragen per E-Mail schneller zu bearbeiten, lassen wir eingehende E-Mails
  > teilweise durch den KI-Dienst Claude der Anthropic auswerten (z. B. gewünschtes
  > Produkt, Menge und Termin). Dabei werden Absenderangaben und Inhalt der E-Mail an
  > Anthropic übermittelt und dort auch in den USA verarbeitet. Anthropic verarbeitet die
  > Daten in unserem Auftrag auf Grundlage eines Auftragsverarbeitungsvertrags mit
  > EU-Standardvertragsklauseln und nutzt sie nicht zum Training seiner KI-Modelle.
  > Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Bearbeitung Ihrer Anfrage) sowie
  > lit. f DSGVO (unser berechtigtes Interesse an einer zügigen Bearbeitung).

## 3. API-Schlüssel erstellen (am Mac, im Browser)

1. In der Console **Settings → API Keys → Create Key**.
2. Name: `gravaix-worker`.
3. Den Schlüssel (beginnt mit `sk-ant-`) **kopieren**. Er wird nur einmal angezeigt.
   Am besten gleich im Passwort-Manager speichern.

Den Schlüssel **nicht** in den Chat, in eine Mail oder ins Repo kopieren.

## 4. Schlüssel auf dem Server eintragen (Terminal am Mac, per SSH)

```bash
ssh celiano@cockpit.gravaix.de
```

Dann auf dem Server (die Eingabe bleibt unsichtbar, Schlüssel einfügen und Enter):

```bash
cd ~/gravaix/infra
read -rsp "Anthropic-Schlüssel + Enter: " K; echo
grep -v -E '^ANTHROPIC_API_KEY=' .env > .env.neu
printf 'ANTHROPIC_API_KEY=%s\n' "$K" >> .env.neu
mv .env.neu .env && chmod 600 .env && unset K
grep '^ANTHROPIC_' .env | sed -E 's/=(.+)/= ✓ gesetzt/'
```

Die letzte Zeile sollte `ANTHROPIC_API_KEY= ✓ gesetzt` zeigen. Dann den Worker mit dem
neuen Schlüssel starten:

```bash
docker compose up -d worker
```

Danach die `.env` im Passwort-Manager aktualisieren.

## 5. Testen

1. Etwa 10 Minuten warten (so oft prüft der Worker).
2. Im Cockpit **Mails → Anfragen (KI)** öffnen. Oben steht der letzte Lauf, z. B.
   „4 Mails geprüft, 1 Anfrage erkannt“.
3. Zum Ausprobieren dir selbst von einer anderen Adresse eine Anfrage schicken, z. B.
   „Hallo, wir bräuchten 50 gravierte Kugelschreiber mit unserem Logo bis 20. Januar.“
4. Bei einer erkannten Anfrage **Auftrag anlegen** klicken: Produkt, Menge, Gravur und
   Deadline sollten schon ausgefüllt sein. Prüfen, Preis ergänzen, speichern.

Steht oben ein Fehler wie „API-Schlüssel ungültig“, den Schlüssel neu eintragen (Schritt 4).
Logs auf dem Server:

```bash
cd ~/gravaix/infra && docker compose logs --tail 50 worker
```

## Kosten

Standardmodell ist **Claude Opus 5.5** (sehr gut im Verstehen, 4 $ / 20 $ pro 1 Mio. Tokens).
Bei etwa 20 geprüften Mails am Tag sind das grob **5–15 $ im Monat**. Unten auf der Seite
„Anfragen (KI)“ steht, was die letzten 30 Tage ungefähr gekostet haben; genau steht es im
Anthropic-Konto unter **Usage**.

Günstiger geht es mit **Claude Haiku 5.5** (etwa 40-mal günstiger, meist unter 1 $ im Monat,
erkennt einfache Anfragen gut, ist bei kniffligen Mails aber ungenauer). Umstellen:

```bash
cd ~/gravaix/infra
grep -v '^KI_MODELL=' .env > .env.neu && echo 'KI_MODELL=claude-haiku-5-5' >> .env.neu
mv .env.neu .env && chmod 600 .env && docker compose up -d worker
```

Zusätzliche Bremse: Der Worker prüft höchstens **200 Mails von Menschen pro 24 Stunden**
(`KI_MAX_PRO_TAG` in der `.env`) und dazu höchstens 60 % davon an Systemmails (Versand,
Rechnungen, Konten – also 120). Mails von Menschen kommen immer zuerst dran, damit eine
Kundenanfrage nie am Limit scheitert.

## Ausschalten

Zeile `ANTHROPIC_API_KEY=` in `infra/.env` leeren (wie in Schritt 4, nur ohne Schlüssel)
und `docker compose up -d worker`. Bereits erkannte Anfragen bleiben im Cockpit sichtbar.
Den Schlüssel in der Anthropic-Console unter **API Keys** löschen.
