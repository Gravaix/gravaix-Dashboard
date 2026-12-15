# Fehlersuche: Claude schaut selbst nach

Es gibt zwei Wege, damit Claude bei Problemen nicht raten muss und du keine Befehle abtippen musst.

## 1. Claude Code auf dem Mac (voller Zugriff)

Eine Claude-Code-Sitzung **auf deinem Mac** kann sich mit deinem SSH-Schlüssel am Server
anmelden: Logs lesen, Dienste neu starten, die Datenbank abfragen. Im Terminal auf dem Mac:

```bash
cd ~/Pfad/zum/gravaix-Dashboard && claude
```

(Pfad durch den Ordner ersetzen, in dem das Repo auf dem Mac liegt.) Dann einfach
beschreiben, was nicht geht. Befehle mit `sudo` gibt Claude dir weiter zum Kopieren.

## 2. Diagnose-Adresse (für Claude in der Cloud)

`https://cockpit.gravaix.de/api/diagnose` zeigt den technischen Zustand: welche
Hintergrund-Jobs wann liefen und mit welchem Ergebnis, welche Ordner als 1–7 erkannt wurden,
wie viele Mails die KI heute geprüft hat. **Keine Mailtexte, Betreffs, Absender oder
Kundendaten.** Ohne den richtigen Schlüssel gibt es die Adresse nicht („nicht gefunden“).

### Einrichten (einmalig, auf dem Server)

```bash
cd ~/gravaix/infra && T=$(openssl rand -hex 32) && grep -v '^DIAGNOSE_TOKEN=' .env > .env.neu && echo "DIAGNOSE_TOKEN=$T" >> .env.neu && mv .env.neu .env && chmod 600 .env && docker compose up -d cockpit && echo "Schlüssel: $T"
```

Der Befehl erzeugt einen zufälligen Schlüssel, schreibt ihn in die `.env`, startet das Cockpit
neu und zeigt den Schlüssel **einmal** an. Diesen Schlüssel trägst du in das sichere Formular
ein, das Claude dir anzeigt (Host `cockpit.gravaix.de`). Claude sieht den Schlüssel selbst nie,
er wird nur bei Anfragen an das Cockpit automatisch mitgeschickt. **Nicht in den Chat kopieren.**

### Neuer Schlüssel / ausschalten

- Neuer Schlüssel: den Befehl oben noch einmal ausführen und den neuen Schlüssel im
  Formular eintragen (der alte gilt dann nicht mehr).
- Ausschalten: Zeile entfernen und Cockpit neu starten:

```bash
cd ~/gravaix/infra && grep -v '^DIAGNOSE_TOKEN=' .env > .env.neu && mv .env.neu .env && chmod 600 .env && docker compose up -d cockpit
```
