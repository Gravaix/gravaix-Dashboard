# Lexware: Belege direkt aus dem Cockpit senden

Das Cockpit findet Rechnungs-PDFs in deinem Postfach und schickt sie auf Knopfdruck an
Lexware Office. Dort liegen sie unter **Belege → Zu prüfen**. Prüfen und buchen machst du
weiterhin in Lexware. Die Mail bleibt unverändert im Postfach.

Nötig ist der Tarif **XL** (nur der hat die Schnittstelle „Public API“).

## 1. Schlüssel erstellen (am Mac, im Browser)

1. <https://app.lexware.de/addons/public-api> öffnen und anmelden.
2. **API-Schlüssel erstellen**, Name z. B. `gravaix-cockpit`.
3. Schlüssel kopieren und im Passwort-Manager sichern. Er wird nur einmal angezeigt.

Den Schlüssel **nicht** in den Chat, in eine Mail oder ins Repo kopieren.
Er gilt höchstens 24 Monate. Trag dir einen Termin zum Erneuern ein.

## 2. Schlüssel eintragen (Terminal am Mac)

```bash
ssh -t celiano@cockpit.gravaix.de '~/gravaix/infra/lexware-schluessel.sh'
```

Schlüssel einfügen (er bleibt unsichtbar) und Enter drücken. Das Skript testet ihn bei
Lexware, speichert ihn nur, wenn er funktioniert, und startet Cockpit und Worker neu.
Später erneuern geht mit demselben Befehl.

## 3. Ausprobieren (im Cockpit unter „Belege“)

1. Unten **Verbindung testen**: Es erscheint der Name deines Lexware-Kontos.
2. Belege, die du schon selbst hochgeladen hast, mit **Schon drin** abhaken.
   Was kein Beleg ist (z. B. Lieferschein): **Ignorieren**.
3. Bei **einem** Beleg auf **An Lexware** tippen und in Lexware unter „Zu prüfen“ nachsehen.
4. Passt alles, den Rest einzeln senden oder **Alle … offenen senden**.

## Beträge in der Liste

Der Betrag rechts am Beleg wird aus dem PDF gelesen und hilft dir beim Vergleichen mit den
Bankumsätzen. Bei eingescannten Rechnungen steht dort „Betrag siehe PDF“. Maßgeblich ist immer
das PDF: In Lexware werden Betrag und Steuer getrennt davon erfasst.

## Automatik

Nach dem ersten gesendeten Beleg erscheint **Automatik einschalten**. Dann schickt der Worker
alle 10 Minuten neue Belege von selbst. Das gilt nur für Belege, die **nach** dem Einschalten
gefunden werden. Ältere gehen weiterhin nur per Klick raus.

Das Cockpit erkennt Rechnungen an Ordner, Betreff und Dateiname. Es kann also auch mal ein
PDF dabei sein, das kein Beleg ist. Das löschst du dann in Lexware unter „Zu prüfen“.

## Wenn etwas nicht klappt

- **„nimmt den API-Schlüssel nicht an“**: abgelaufen oder gelöscht. Neuen erstellen, Schritt 2.
- **„braucht den Tarif XL“**: Tarif in Lexware prüfen.
- **Roter Text am Beleg**: Diese Datei geht nicht, z. B. größer als 5 MB. Von Hand hochladen
  und **Schon drin** tippen.
- **Doppelt gesendet?** Dieselbe Datei erkennt Lexware wieder und legt sie nicht noch mal an.
  Eine Rechnung, die du als anderes PDF oder Foto hochgeladen hast, erkennt es nicht.

## Umsatz und Ausgaben unter „Ziele“

Das Cockpit liest alle 6 Stunden die Belege ab 2026 aus Lexware (nur lesen, in Lexware ändert
sich nichts). Sofort geht es mit **Ziele → Lexware abgleichen**. Gespeichert werden Beträge,
Datum und bei Ausgaben Lieferant und Kategorie, aber keine Kundennamen.

- **Einnahmen** = Rechnungen und Einnahmenbelege (SumUp, eBay …) minus Gutschriften, nach
  Belegdatum, auch wenn sie noch nicht bezahlt sind.
- **Ausgaben** = Eingangsrechnungen minus Gutschriften.
- Nicht dabei: Entwürfe, Stornos, Abschlagsrechnungen (der Betrag steht in der Schlussrechnung)
  und Belege unter „Zu prüfen“.
- Erledigte Aufträge zählen ab 2026 nicht zusätzlich, sonst wäre der Umsatz doppelt.
- Bis Ende 2026 sind es die vollen Beträge (Kleinunternehmer), ab 2027 die Nettobeträge.

## Seite „Kosten“

Teilt deine Ausgaben aus Lexware automatisch ein: **Fixkosten** (Abos, Versicherungen, Beiträge),
**variable Kosten** (Ware, Verpackung, Porto, Gebühren), **Werbung & Sonstiges** und
**Anschaffungen** (Maschinen, Möbel).

- Falsch eingeordnet? Unten unter „Einordnung ändern“ die richtige Kostenart wählen. Das gilt auch
  für künftige Belege dieses Lieferanten in dieser Kategorie.
- Was du in Lexware ohne Beleg direkt am Bankumsatz buchst (z. B. Miete), gibt die Schnittstelle
  nicht heraus. Trag es unter „Kosten ohne Beleg“ mit Startmonat ein, dann zählt es auf der Seite
  „Kosten“ und unter „Ziele“ mit. Endet es, den letzten Monat eintragen statt löschen.
- Ein Abo gilt als fix, sobald es in mindestens zwei Monaten bezahlt wurde. Bleibt die Zahlung
  aus, steht es unter „Nicht mehr aktiv“ und zählt nicht mehr mit.
