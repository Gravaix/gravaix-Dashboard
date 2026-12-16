# Roadmap Gravaix Cockpit & Shop

Ein Schritt gilt erst als erledigt, wenn er auf dem Server läuft und Celiano ihn getestet hat.

## Phase 0: Fundament
- [x] GitHub-Repo `gravaix-dashboard` (privat) mit 2FA-Account
- [x] Claude Code mit Repo verbunden
- [x] IONOS VPS L+ gebucht (Ubuntu 24.04, 8 GB RAM, Rechenzentrum Spanien), SSH-Key per Cloud-Config hinterlegt
- [x] Server absichern: eigener Nutzer, SSH nur per Key, Firewall (ufw), Fail2ban, automatische Sicherheitsupdates
- [x] Docker + Docker Compose installieren (Caddy kommt als Container)
- [x] DNS bei IONOS: A-Records für `cockpit` und `cal` auf die VPS-IP
- [x] Deployment: Code per Deploy-Key auf den Server geholt, Caddy läuft mit HTTPS
- [x] Automatische Updates: Server holt neue Versionen von `main` selbst (alle 5 Minuten, mit Backup vorher)
- [x] Tägliches Backup eingerichtet und einmal Wiederherstellung getestet (PostgreSQL, nachts 3:30, 14 Tage)
- [x] Backup-Kopie außerhalb des Servers: verschlüsselt im IONOS Object Storage Frankfurt (Objektsperre 30 Tage), Wiederherstellung getestet

## Phase 1: Cockpit (`cockpit.gravaix.de`)

### 1.1 Grundgerüst & Login
- [x] Next.js-App mit Layout und Navigation (Übersicht, Mails, Aufträge, Kalender)
- [x] Login mit Passwort + Zwei-Faktor (Authenticator-App)
- [x] Mobil gut bedienbar

### 1.2 Mails
- [x] IONOS-Postfach anbinden (IMAP), Ordner anzeigen
- [x] Mails lesen und Anhänge öffnen (nur lesend, Bilder erst nach Klick)
- [x] Mails suchen, als gelesen markieren
- [x] Antworten und neue Mails senden (SMTP), mit Verlauf wie in Outlook
- [x] Mails in Ordner verschieben, als erledigt markieren

### 1.3 Auftragsboard
- [x] Kanban: Anfrage → Angebot → Produktion → Versand → Erledigt
- [x] Auftrag mit Kunde, Produkt, Menge, Gravurdaten/Logo-Dateien, Deadline, Preis, Notizen
- [x] Mit einem Klick aus einer Mail einen Auftrag anlegen (Mail bleibt verknüpft)
- [x] Preise mit MwSt.-Schalter (Kleinunternehmer bis 2026 / Regelbesteuerung ab 2027)

### 1.4 Kalender
- [x] Radicale unter `cal.gravaix.de` mit Login
- [x] Kalender: Aufträge, Termine, Privat
- [x] Kalenderansicht im Cockpit (Tag/Woche/Monat), Termine anlegen und bearbeiten
- [x] Sync mit Apple Kalender auf iPhone und Mac (Anleitung in `/docs`) – iPhone getestet, Mac übersprungen (Wechsel auf Windows)
- [ ] Termin direkt aus einer Mail anlegen
- [ ] Deadlines aus dem Auftragsboard erscheinen automatisch im Kalender

### 1.5 Übersicht
- [ ] Neue Anfragen, offene Aufträge nach Status, Termine heute/diese Woche, fällige Deadlines

### 1.6 KI-Assistent (optional)
- [ ] Neue Mails vorsortieren und Anfragen erkennen (Claude API)
- [ ] Antwortentwürfe vorschlagen, Versand nur nach Freigabe
- [ ] Aus Anfrage-Mails Auftragsdaten vorausfüllen

### 1.7 Ziele (Geschäftsplan KfW 2027–2029)
- [ ] Umsatzziele pro Monat und Jahr aus dem Geschäftsplan (2027: 100.000 €, 2028: 150.000 €, 2029: 180.000 €), im Cockpit änderbar
- [ ] Ist-Umsatz aus erledigten Aufträgen + Korrektur von Hand pro Monat, Diagramm Plan gegen Ist, Stand „vor/hinter Plan“
- [ ] Frühwarnung: zwei Quartale in Folge unter 80 % des Plans
- [ ] Umsatz-Karte auf der Übersicht
- [ ] Kennzahlen aus dem Geschäftsplan: Anfragen, Auftragsquote, Neukunden, Wiederkehrquote, Materialquote (Plan 20 %), Marketingbudget
- [ ] Umsatzquelle je Auftrag: Lasergrafics-Übernahme (Plan 60.000 €) / eigene Kunden (Plan 40.000 €)
- [ ] Feste Termine aus dem Plan (Liste unter Ziele → Termine, automatisch im Kalender „Termine“ mit Erinnerung): Kaufpreis und Beratungsraten Lasergrafics, Zwischenauswertung Q2 2027, Planumsatz-Meilensteine, Tilgung ab 2029

## Gravaix-Hub: Automatisierung (Planung Dezember 2026)
Ziel: Das Cockpit erledigt Routinearbeit selbst, Celiano schaut drüber und gibt frei.
Mails werden weiterhin nie ohne Celianos Klick versendet.
- [ ] Tagesplan „Heute zu tun“ auf der Übersicht (Deadlines, Plan-Termine, Anfragen, Angebote nachfassen, Lager, Belege) und jeden Morgen als Kalendereintrag mit Erinnerung um 7:30
- [ ] Worker-Container (Hintergrundjobs): Rechnungs-PDFs alle 10 Min. aus dem Postfach holen, Liste „Belege für Lexware“ zum Abhaken, Kalender alle 6 Std. abgleichen, Lebenszeichen im Cockpit
- [ ] Datenschutz-Entscheidung für die KI (Claude direkt mit AVV oder über EU-Rechenzentrum Frankfurt), Datenschutzerklärung ergänzen
- [ ] Mail-Regeln ohne KI: Worker lernt aus den bisherigen Ordnern, Vorschläge zum Übernehmen, Posteingang alle 10 Min. sortieren, Protokoll mit Rückgängig
- [ ] KI-Anfragen-Erkennung (Claude über die Anthropic-API): neue Mails prüfen, Seite „Anfragen (KI)“, Auftrag vorausfüllen, Tageslimit (Anleitung: `docs/ki-einrichten.md`)
- [ ] Mail-Ordnung wie in Outlook: Rechnungen zuerst nach „4 Rechnungen & Belege“, Makito-Unterordner, Newsletter nach 7, KI-Anfragen nach 1, farbige Fähnchen (Rot/Gelb/Grün), Ansichten „Unbeantwortet“ und „Markiert“, einmal Aufräumen mit Vorschau und Rückgängig
- [ ] Neue Optik wie eine iPhone-App: hell am Tag, dunkel am Abend (folgt der iPhone-Einstellung), Gold nur als Akzent, gruppierte Listen, unten 5 Punkte mit „Mehr“. Schritt 1: Grundlage, „Heute“, „Aufträge“, „Mehr“. Schritt 2: Auftrag, Pakete. Schritt 3: Mails (Postfächer wie Apple Mail) und Kunden (wie Kontakte). Weiter: übrige Seiten
- [ ] KI-Sortierung: Claude wählt für jede neue Mail im Posteingang den Ordner (auch Systemmails), verschiebt nur bei sicherer Wahl, Rückgängig sperrt den Absender für diesen Ordner, Hinweis im Mail-Kasten
- [ ] Antwortentwürfe zu Anfragen, Versand nur per Klick
- [ ] Lexware Office (ab Januar 2027, Tarif XL mit Public API): Eingangsrechnungen per Klick oder automatisch als Beleg hochladen (fertig, Anleitung: `docs/lexware.md`), später Rechnungsumsatz ins Ziele-Dashboard
- [ ] Angebote als PDF: Firmendaten unter Einstellungen, Angebot aus dem Auftrag (Positionen, Nummer AN-JJJJ-NNN, MwSt.-Umschaltung), PDF mit Briefkopf, per Mail mit Anhang (nur per Klick) (Anleitung: `docs/angebote.md`)
- [ ] Kundenkartei: Kunden automatisch aus Aufträgen, Kontakt, Anschrift für Angebote, Umsatz, Zusammenführen (Anleitung: `docs/kunden.md`)
- [ ] Angebote nachfassen: Status offen/angenommen/abgelehnt, Erinnerung nach 7 Tagen in „Heute zu tun“, vorbereitete Erinnerungsmail, Übersicht mit Annahmequote
- [ ] Preisliste mit Beispielpreisen, Mengenrabatt, Preisrechner (Material, Rohertrag, Materialquote), Übernahme in Auftrag und Angebot (Anleitung: `docs/preise.md`)
- [ ] Stundensatz aus der Finanzplanung (Betriebskosten + Privatbedarf ÷ Stunden), Arbeitszeit je Posten, Mindestpreis und Verdienst pro Stunde im Rechner
- [ ] Fotos vom fertigen Stück (Kamera am Handy, automatisch verkleinert, ohne Standortdaten), Galerie mit Suche, Fotos auf der Kundenkarte
- [ ] Gravurfreigabe per Link (Vorschau ohne Preis, Versionen, Hinweise in der Übersicht – Anleitung: `docs/freigabe.md`)
- [ ] Lager: Rohmaterial, Verpackung, Ersatz- und Verschleißteile mit Mindestbestand, Schnellbuchung −1/+1, Verlauf, Archiv und Nachbestell-Karte auf der Übersicht
- [ ] Pakete: Worker liest alle 10 Min. die Versand-Mails, erkennt Sendungsnummern (DHL, DPD, GLS, Hermes, UPS, FedEx, Amazon) und den Liefertag, Seite „Pakete“ (kommt an / verschickt / angekommen), Hinweise in „Heute“, Paket am Auftrag (Anleitung: `docs/pakete.md`)
- [ ] Push-Hinweise aufs iPhone (Home-Bildschirm-App) und in den Browser: neue Anfragen, Pakete, Deadlines morgens, Gravurfreigaben; pro Gerät einstellbar, Nachtruhe 22–7 Uhr (Anleitung: `docs/push.md`)
- ~~Laserparameter-Datenbank~~ – entfällt, die Parameter liegen in xTool Studio
- [ ] Tagesbriefing jeden Morgen im Cockpit
- [ ] Marketing: Besucherzahlen der Webseite, Content-Plan, Budget gegen Plan

## Phase 2: Webseite & Shop (`gravaix.de`, bisher Onepage)
Webseite und Shop werden eine gemeinsame Next.js-Seite auf dem eigenen Server. Onepage läuft weiter, bis die neue Seite fertig ist, und wird erst danach gekündigt.
- [ ] Inhalte der bisherigen Onepage-Seite übernehmen (Texte, Bilder, Leistungen, Kontakt), dabei auffrischen
- [ ] Startseite, Leistungen, Referenzen, Kontakt, Impressum, Datenschutz
- [ ] Medusa-Backend mit Produkten, Varianten, Lager, MwSt.
- [ ] Next.js-Shop: Startseite, Kategorien, Produktseiten, Warenkorb, Checkout
- [ ] Gravur-Editor: Logo-Upload, Text, Schriftauswahl, Live-Vorschau auf dem Produkt, Export als laserfertige SVG
- [ ] Stripe (Karte, Apple/Google Pay, Klarna, SEPA), ggf. PayPal
- [ ] Rechtliches: Impressum, AGB, Widerruf (Ausnahme personalisierte Ware), Datenschutz, Button „zahlungspflichtig bestellen“, Cookie-Hinweis
- [ ] Bestell- und Versandmails
- [ ] Shop-Bestellungen landen automatisch im Auftragsboard
- [ ] Testbestellungen, dann Launch
- [ ] Umzug: Weiterleitungen für alte Links, dann DNS von `gravaix.de` auf den Server (nur mit Celianos Freigabe; Mail-Einträge bei IONOS bleiben unverändert), danach Onepage kündigen

## Später / Ideen
- Etsy- und eBay-Bestellungen ins Auftragsboard holen
- Makito-Katalog per API in den Shop
- Social-Media-Content-Planung im Cockpit
