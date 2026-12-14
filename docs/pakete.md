# Pakete – wann kommt was?

Das Cockpit sucht in deinen Mails nach Sendungsnummern und zeigt dir auf einen Blick,
welche Pakete wann ankommen und was du selbst verschickt hast.

## Wo finde ich das?
- **Mehr → Pakete**: die ganze Übersicht
  - **Kommt an**: Pakete an dich, sortiert nach Tag (Heute, Morgen, Datum …).
    Oben unter „Achtung“ stehen Pakete, die du abholen musst oder bei denen es ein Problem gibt.
  - **Verschickt**: Pakete, die du an Kunden geschickt hast
  - **Angekommen**: zugestellte Pakete der letzten Zeit
- **Heute**: Gruppe „Pakete an dich“, und „Paket abholen“ / Probleme landen unter „Jetzt erledigen“
- **Auftrag**: das Paket zum Auftrag steht direkt im Auftrag. Gibt es noch keins und der Auftrag
  ist im Versand, kannst du dort „Sendungsnummer eintragen“ tippen.

## Ein Paket ansehen
Tippst du ein Paket an, siehst du es wie beim Paketdienst:
- oben ein Kopf in den Farben des Paketdienstes (DHL gelb, GLS blau, DPD rot …) mit Stand
  und Fortschritt (Angekündigt → Unterwegs → In Zustellung → Zugestellt)
- die Sendungsnummer zum Kopieren
- Absender und Empfänger, wenn eine Mail sie nennt
- den **Verlauf**: jede Versand-Mail zum Paket als ein Schritt, mit Datum und „Mail öffnen“

Schritte, zu denen keine Mail kam, kennt nur der Paketdienst: dafür gibt es den Knopf
**„Live beim Paketdienst ansehen“**.

## Woher kommen die Daten?
Der Worker (das Hintergrundprogramm auf dem Server) liest **alle 10 Minuten** diese Mails der letzten 30 Tage:
- Ordner „3 Versand & Tracking“ (alle Mails)
- Posteingang und „2 Lieferanten“ (nur Mails, die nach Versand aussehen)
- Gesendet (deine eigenen Versandmails an Kunden → „Verschickt“, mit Auftrag verknüpft,
  wenn die Mail-Adresse zum Kunden passt)

Erkannt werden DHL, DPD, GLS, Hermes, UPS, FedEx und Amazon. Der Ankunftstag und der Stand
(unterwegs, kommt heute, abholbereit, zugestellt, Problem) kommen **aus dem Text der Mails** –
es wird nichts bei den Paketdiensten abgefragt. Den ganz aktuellen Stand zeigt dir der Knopf
**„Live beim Paketdienst ansehen“** im Paket.

Mails werden nur gelesen, nie verschoben oder gelöscht.

## Pakete ohne Zustell-Mail
Nicht jeder Shop oder Paketdienst schickt eine Mail, wenn das Paket da ist. Darum:
- Kommt **4 Tage** nach der letzten Mail nichts mehr (oder ist der angekündigte Tag vorbei),
  steht das Paket unter **„Schon angekommen?“**. Ein Tipp auf **„Ist da“** legt es ab.
- Nach **14 Tagen** ohne Nachricht gilt es automatisch als angekommen.

## Selbst eingreifen
- **Jetzt prüfen** (oben auf der Seite): Mails sofort durchsuchen statt auf die 10 Minuten zu warten
- **+**: Sendungsnummer von Hand eintragen (Paketdienst wird automatisch erkannt)
- Im Paket: **Ist angekommen**, **Richtung umkehren** (falls falsch erkannt), **Ausblenden**
  (z. B. private Pakete), **Auftrag verknüpfen**
