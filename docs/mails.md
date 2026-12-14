# Mails im Cockpit

Das Cockpit zeigt das IONOS-Postfach info@gravaix.de an – Ordner, Mails, Anhänge.
Das Postfach bleibt die Quelle der Wahrheit: Das Cockpit ändert dort nur
Markierungen (gelesen, beantwortet), verschiebt Mails auf deinen Klick (oder nach Mail-Regeln, die du übernommen
hast) in andere Ordner und legt gesendete Mails in „Gesendet“ ab. Gelöscht wird nie etwas.

## Einmalig einrichten (auf dem Server)

1. Code holen:

   ```bash
   cd ~/gravaix && git pull
   ```

2. Postfach-Zugang in `infra/.env` eintragen. Das Passwort ist dasselbe wie in
   Apple Mail für info@gravaix.de. Die Eingabe bleibt unsichtbar:

   ```bash
   cd ~/gravaix/infra
   read -rsp "Passwort von info@gravaix.de + Enter: " M; echo
   grep -v -E '^MAIL_(USER|PASSWORD)=' .env > .env.neu
   printf 'MAIL_USER=info@gravaix.de\nMAIL_PASSWORD=%s\n' "$M" >> .env.neu
   mv .env.neu .env && chmod 600 .env && unset M
   grep '^MAIL_' .env | sed -E 's/=(.+)/= ✓ gesetzt/'
   ```

3. Cockpit neu bauen und starten:

   ```bash
   docker compose up -d --build
   ```

4. Im Browser `https://cockpit.gravaix.de/mails` öffnen.

Danach die `.env` im Passwort-Manager aktualisieren (`cat ~/gravaix/infra/.env`).

## Gut zu wissen

- **Aufbau wie Apple Mail:** „Mails“ öffnet den Posteingang. Am Handy führt oben
  links **‹ Postfächer** zur Übersicht: Posteingang, Unbeantwortet, Markiert,
  Anfragen (KI), alle Ordner und die Werkzeuge (Belege, Mail-Regeln). Am Mac steht
  das als Spalte links. Der Stift oben rechts schreibt eine neue Mail; in einer
  Mail stehen Antworten, Allen, Auftrag und Termin als Knöpfe oben.
- **Gelesen:** Öffnest du eine ungelesene Mail, wird sie als gelesen markiert –
  auch in Apple Mail und am iPhone. Mit „Als ungelesen markieren“ stellst du das zurück.
- **Senden:** Stift oben rechts (Neue Mail) oder „Antworten“ / „Allen antworten“ in
  einer Mail. Raus geht eine Mail erst, wenn du nach „Senden …“ noch einmal
  „Ja, jetzt senden“ bestätigst. Gesendete Mails liegen danach im Ordner
  „Gesendet“, also auch in Apple Mail. Als Absender erscheint
  „Gravaix Lasermanufaktur <info@gravaix.de>“ (änderbar mit `MAIL_ABSENDER_NAME`
  in `infra/.env`). Vorerst nur Text, ohne Anhänge und ohne Signatur.
- **Adressvorschläge:** Beim Tippen in „An“ oder „Cc“ schlägt das Cockpit Adressen
  vor, mit denen du schon Mails ausgetauscht hast (aus allen Ordnern außer Spam
  und Papierkorb, häufige zuerst). Auswahl mit Klick oder Pfeiltasten + Enter.
  Die Liste wird alle 30 Minuten und nach jedem Senden aufgefrischt.
- **Erledigt / Verschieben:** In einer geöffneten Mail verschiebt „Erledigt“ sie
  nach „1 Kunden & Anfragen/Erledigt“. Mit „Verschieben nach …“ geht jeder andere
  Ordner (außer Papierkorb). Danach steht oben in der Liste „Ansehen“ und
  „Rückgängig“. Das Verschieben siehst du sofort auch in Apple Mail.
- **Verlauf:** Unter jeder Mail stehen alle Mails derselben Unterhaltung – aus
  dem Posteingang, aus „Gesendet“ und aus dem aktuellen Ordner, älteste zuerst.
  Beim Antworten steht der Verlauf unter dem Formular („Worum es geht“).
  Mails in anderen Ordnern (z. B. „1 Kunden & Anfragen“) erscheinen dort nur,
  wenn du die Mail in genau diesem Ordner öffnest.
- **Suchen:** Das Suchfeld über der Liste sucht im gerade geöffneten Ordner nach
  Absender, Empfänger, Betreff und Text der Mail.

- **Bilder von außen** werden erst nach Klick auf „Bilder laden“ angezeigt. So
  erfahren Absender nicht über Tracking-Pixel, dass du die Mail geöffnet hast.
- **Skripte in Mails** laufen nie, Formulare in Mails funktionieren nicht.
- **Anhänge:** PDFs und Bilder öffnen sich im Browser, alles andere wird heruntergeladen.
- Ändert sich das Passwort von info@gravaix.de, muss es auch in `infra/.env`
  geändert werden (Schritt 2 und 3 wiederholen).

## Anfragen (KI)

Unter **Mails → Anfragen (KI)** stehen Mails, die Claude als Kundenanfrage erkannt hat,
mit Produkt, Menge, Gravur und Deadline. „Auftrag anlegen“ öffnet das Auftragsformular
schon ausgefüllt. In der Mail selbst steht die Einschätzung oben als kurzer Kasten.
Einrichten: `docs/ki-einrichten.md`.

## Mail-Regeln: Posteingang automatisch sortieren

Unter **Mails → Mail-Regeln** (am Mac in der Spalte links unter „Werkzeuge“, am Handy oben links auf **‹ Postfächer** tippen).

1. **Lernen:** Einmal am Tag schaut der Worker, wo du Mails der letzten 12 Monate
   selbst abgelegt hast. Liegen mindestens 3 Mails eines Absenders zu mindestens 90 %
   im selben Ordner, entsteht ein **Vorschlag**, z. B. „Alle von @trotec.de →
   2 Lieferanten (14 von 14)“. Bei Gmail, Web.de, GMX & Co. gilt der Vorschlag nur
   für die genaue Adresse, nicht für alle Nutzer des Anbieters.
2. **Entscheiden:** „Übernehmen“ oder „Ablehnen“. Abgelehnte Vorschläge kommen nicht
   wieder (unter „Abgelehnt“ kannst du sie zurückholen).
3. **Sortieren:** Alle 10 Minuten verschiebt der Worker neue Mails aus dem Posteingang
   nach den übernommenen Regeln – auch in Apple Mail und am iPhone sichtbar.
   Mails mit **Fähnchen** bleiben immer im Posteingang. Ungelesen bleibt ungelesen.
4. **Zurücknehmen:** Unter „Zuletzt einsortiert“ holt „Rückgängig“ eine Mail dorthin
   zurück, wo sie vorher lag. Diese Mail wird danach nicht wieder verschoben.

Eigene Regeln gehen auch: nach Domain („trotec.de“), genauer Adresse oder Text im
Betreff („Versandbestätigung“). Gelöscht wird nie etwas.

### In welcher Reihenfolge sortiert wird

Für jede neue Mail im Posteingang, alle 10 Minuten:

1. **Bleibt liegen:** Mails mit Fähnchen, eigene Mails und Mails, die du mit
   „Rückgängig“ zurückgeholt hast.
2. **Rechnung?** PDF-Anhang und im Betreff oder Dateinamen ein Wort wie Rechnung,
   Invoice, Factura, Beleg, Quittung → **4 Rechnungen & Belege**. Das gilt auch für
   Lieferanten: Die Rechnung von Makito landet bei den Rechnungen, nicht bei Makito.
3. **Regel?** Übernommene Regeln (Adresse vor Domain vor Betreff) → ihr Ordner.
4. **Newsletter?** Massenmails mit Abmelde-Link → **7 Werbung & Newsletter**.
5. **KI** (wenn eingerichtet, siehe `docs/ki-einrichten.md`): Claude liest den Rest.
   - **Kundenanfragen** → **1 Kunden & Anfragen** (stehen auch unter „Anfragen (KI)“).
   - Alles andere kommt in den passenden Ordner, **aber nur, wenn Claude sich sicher ist**:
     Antworten von Kunden → 1, Versandmails → 3, Login- und Kontomails → 6, Werbung → 7 …
     Claude kennt dafür die Ordner und die bekannten Absender aus deinen Mail-Regeln.
   - Unsicher, privat, Finanzamt, Bank & Co. → **bleibt im Posteingang**.
6. Sonst bleibt die Mail im Posteingang.

Im Protokoll unter „Zuletzt einsortiert“ steht dabei „Kundenanfrage (KI)“ oder
„Einsortiert (KI)“. **Rückgängig** holt die Mail zurück – und Claude verschiebt Mails
dieses Absenders danach nicht mehr in diesen Ordner. In der Mail selbst steht oben im
Kasten, welcher Ordner passen würde (auch wenn Claude unsicher war).

Kreislauf: Was die KI einsortiert, lernt der Worker nachts als **Regel-Vorschlag**
(„Alle von @dhl.de → 3 Versand“). Übernimmst du ihn, sortiert ab dann die Regel –
schneller und ohne KI-Kosten.

Zur Sicherheit sucht „Belege für Lexware“ auch in **2 Lieferanten** (mit Makito)
nach Rechnungen. Eine Rechnung, die doch dort liegt, geht also nicht verloren.

### Aufräumen & Ordner (einmalig)

Unter **Mails → Mail-Regeln → „Aufräumen & Ordner“**:

1. **Ordner einrichten:** benennt „4 Rechnungen“ in „4 Rechnungen & Belege“ und
   „7 Werbung & Akquise“ in „7 Werbung & Newsletter“ um, legt **2 Lieferanten/Makito**
   an und eine Regel „alles von Makito → Makito“. Regeln und Belege ziehen mit.
2. **Vorschau anzeigen:** zeigt genau, welche Mails aus Posteingang und
   „2 Lieferanten“ wohin wandern würden, und warum.
3. **Jetzt aufräumen:** verschiebt sie. Unten steht jeder Lauf mit
   **„Ganzen Lauf rückgängig“**, das legt alle Mails dorthin zurück, wo sie waren.

### Fähnchen und Ansichten

- **Fähnchen:** In der Mail oben rechts Rot, Gelb oder Grün anklicken (nochmal
  klicken oder durchgestrichenes Fähnchen = entfernen). Die Farben erscheinen auch
  in Apple Mail und am iPhone. Mails mit Fähnchen sortiert der Worker nie weg.
- **Markiert:** alle Mails mit Fähnchen aus allen Ordnern auf einen Blick.
- **Unbeantwortet:** Kundenmails in „1 Kunden & Anfragen“ (letzte 60 Tage), auf die
  du noch nicht geantwortet hast, älteste zuerst.

Beide Ansichten stehen oben in den Postfächern (am Mac in der Spalte links, am Handy über **‹ Postfächer**).

### Welcher Ordner wofür

| Ordner | Hinein kommt … |
|---|---|
| Posteingang | nur Neues, das noch niemand einsortiert hat – idealerweise fast leer |
| 1 Kunden & Anfragen | Kundenanfragen (automatisch per KI) und laufende Gespräche; fertig → „Erledigt“ |
| 2 Lieferanten | alle Lieferanten außer Makito |
| 2 Lieferanten/Makito | alles von Makito außer Rechnungen |
| 3 Versand & Tracking | Versandbestätigungen, Sendungsverfolgung, Paketdienste |
| 4 Rechnungen & Belege | alle Rechnungen und Belege – landen automatisch unter „Belege für Lexware“ |
| 5 Lasergrafics Übernahme | alles zur Übernahme |
| 6 Tools & Abos | Software, Abos, Konten |
| 7 Werbung & Newsletter | Newsletter, Werbung, Messen, Kooperationen |

Tipp: Unbekannte Absender sortiert keine Regel – das übernimmt die KI, aber nur, wenn
sie sich sicher ist. Kundenanfragen landen immer in **1 Kunden & Anfragen**, und eine
Mail mit **Fähnchen** bleibt immer im Posteingang. So geht nichts unter.
