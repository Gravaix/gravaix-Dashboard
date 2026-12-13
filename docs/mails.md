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

- **Gelesen:** Öffnest du eine ungelesene Mail, wird sie als gelesen markiert –
  auch in Apple Mail und am iPhone. Mit „Als ungelesen markieren“ stellst du das zurück.
- **Senden:** „Neue Mail“ über der Liste oder „Antworten“ / „Allen antworten“ in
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

Unter **Mails → Mail-Regeln** (in der Seitenleiste, am Handy unter der Ordner-Auswahl).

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
4. **Zurücknehmen:** Unter „Zuletzt einsortiert“ holt „Rückgängig“ eine Mail zurück in
   den Posteingang. Diese Mail wird danach nicht wieder verschoben.

Eigene Regeln gehen auch: nach Domain („trotec.de“), genauer Adresse oder Text im
Betreff („Versandbestätigung“). Gelöscht wird nie etwas.

### Welcher Ordner wofür (Vorschlag)

| Ordner | Hinein kommt … |
|---|---|
| Posteingang | nur Neues, das noch niemand einsortiert hat – idealerweise fast leer |
| 1 Kunden & Anfragen | laufende Gespräche mit Kunden; fertig → „Erledigt“ (Knopf in der Mail) |
| 2 Lieferanten | Angebote, Auftragsbestätigungen, Absprachen mit Lieferanten |
| 3 Versand & Tracking | Versandbestätigungen, Sendungsverfolgung, Paketdienste |
| 4 Rechnungen | Eingangsrechnungen – landen automatisch unter „Belege für Lexware“ |
| 5 Lasergrafics Übernahme | alles zur Übernahme |
| 6 Tools & Abos | Software, Abos, Konten, Newsletter von Diensten |
| 7 Werbung & Akquise | eigene Werbung, Messen, Kooperationen |

Tipp: Unbekannte Absender (neue Anfragen) sortiert keine Regel – die bleiben im
Posteingang, bis du sie ansiehst. So geht keine Kundenanfrage unter.
