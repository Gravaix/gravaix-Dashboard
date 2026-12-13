# Auftragsboard im Cockpit

Unter **Aufträge** (`https://cockpit.gravaix.de/auftraege`) stehen alle Aufträge
als Karten in fünf Spalten: **Anfrage → Angebot → Produktion → Versand → Erledigt**.

## So arbeitest du damit

- **Neuer Auftrag:** Knopf oben rechts. Pflicht sind nur „Was?“ und „Kunde“.
  Jeder Auftrag bekommt eine Nummer (z. B. `A-0007`), die du am Telefon oder im
  Betreff nennen kannst.
- **Angaben:** Produkt, Menge, Gravur/Druck (Text, Schrift, Position …) und
  Preis gesamt (netto). Den Preis kannst du wie gewohnt tippen: `249,90`,
  `1.234,50` oder `12`. Bis Ende 2026 ist netto gleich Endpreis (Kleinunternehmer).
- **Gravurdateien & Vorlagen:** Im geöffneten Auftrag unten „Dateien hinzufügen“ –
  Logos, Gravurdateien (SVG, PDF, AI, EPS, LBRN …) oder Kundenfotos, bis 25 MB pro
  Datei, mehrere auf einmal. Sie werden **nicht verändert**. Bilder zeigen ein
  Vorschaubild, Antippen öffnet bzw. lädt herunter. Das ✕ entfernt eine Datei (mit
  Rückfrage). Die Dateien liegen in der Datenbank und sind damit im täglichen Backup
  und in der externen Kopie enthalten.
- **Fotos vom fertigen Stück:** „Foto aufnehmen“ – am Handy kannst du direkt die
  Kamera öffnen oder Fotos aus der Mediathek wählen. Ab Status „In Produktion“ steht
  der Knopf am Handy ganz oben im Auftrag. Fotos werden automatisch gedreht, auf
  2.400 Pixel verkleinert (ca. 0,3–1 MB) und ohne Standortdaten gespeichert. Bei
  „Versand“ oder „Erledigt“ ohne Foto erinnert ein goldener Hinweis daran.
  Ein Bild, das bei den Vorlagen gelandet ist, schiebt das Kamera-Symbol daneben
  zu den Fotos.
- **Galerie:** Aufträge → „Galerie“ zeigt alle Fotos, neueste zuerst, mit Suche
  nach Produkt, Kunde oder Gravur. Die Kundenkarte zeigt die Fotos dieses Kunden.
- **Weiterschieben:** Mit den Pfeilen unten auf der Karte eine Spalte nach links
  oder rechts.
- **Bearbeiten:** Auf die Karte tippen. Dort lassen sich alle Angaben und der
  Status ändern.
- **Reihenfolge:** In jeder Spalte steht oben, was zuerst fällig ist. Überfällige
  Deadlines sind rot, heutige farbig markiert.
- **Erledigt:** Zeigt die letzten 15 erledigten Aufträge. Ältere bleiben in der
  Datenbank gespeichert.
- **Am Handy** stehen die Spalten nebeneinander, zum Wechseln nach links/rechts wischen.

Löschen gibt es bewusst (noch) nicht. Aufträge liegen in der Datenbank auf dem
Server und sind im täglichen Backup enthalten.

## Auftrag aus einer Mail anlegen

- In einer Mail auf **„Auftrag anlegen“** tippen. Das Formular ist vorausgefüllt:
  Betreff als Titel, Absender als Kunde mit E-Mail, der Text der Mail in den Notizen.
- **Anhänge** (z. B. Logos) sind angehakt und werden beim Speichern an den Auftrag
  gehängt. Was du nicht brauchst, einfach abhaken.
- Die Mail bleibt **verknüpft**: Im Auftrag steht oben „Verknüpfte Mail“, in der
  Mail (und in allen Antworten im selben Verlauf) steht der Auftrag. Das klappt auch,
  wenn die Mail später nach „Erledigt“ oder in einen anderen Ordner verschoben wird.
- Bei Mails aus „Gesendet“ wird der Empfänger als Kunde eingetragen.

## Preis und MwSt.

- Den Preis immer **netto** eingeben. Darunter rechnet das Cockpit MwSt. und Brutto aus.
- Im Feld **MwSt.** wählst du pro Auftrag: Kleinunternehmer (keine MwSt.), 19 % oder 7 %.
- **Bis 31.12.2026** bist du Kleinunternehmer (§19 UStG): Netto = Endpreis.
  **Ab 01.01.2027** gilt die Regelbesteuerung mit 19 %.
- Maßgeblich ist der **Liefertag**. Bei neuen Aufträgen stellt sich die MwSt. darum
  automatisch nach der Deadline ein (Deadline im Jahr 2027 → 19 %). Von Hand
  geändert, bleibt deine Wahl stehen.
- Auf dem Board steht der Endpreis, mit MwSt. als „brutto“ markiert.
- Bestehende Aufträge bleiben auf „Kleinunternehmer“.

## Kommt als Nächstes

Kalender (siehe `ROADMAP.md`, Abschnitt 1.4).
