# Push-Hinweise aufs iPhone

Das Cockpit kann dir Mitteilungen schicken – wie eine normale App, auch wenn das Cockpit zu ist:

| Hinweis | Wann |
|---|---|
| **Neue Anfrage** | die KI hat eine Kundenanfrage erkannt (z. B. „Neue Anfrage: Muster GmbH – 50× Kugelschreiber“) |
| **Pakete** | Paket kommt heute, ist abholbereit, hat ein Problem oder ist da |
| **Deadlines** | morgens: Auftrag mit Deadline heute oder morgen |
| **Gravurfreigaben** | ein Kunde hat die Gravur freigegeben oder Änderungen gewünscht |

Jeder Hinweis kommt nur einmal. **Nachts (22–7 Uhr) kommt nichts**; was nachts passiert,
kommt morgens. Antippen öffnet die passende Seite im Cockpit.

Die Hinweise sind verschlüsselt: Apple stellt sie zu, kann sie aber nicht lesen.
Geschickt wird nur an deine eigenen Geräte, nie an Kunden.

## 1. Einmalig: Schlüssel auf dem Server anlegen

Auf dem Server (am Mac im Terminal: `ssh celiano@cockpit.gravaix.de`). Der Befehl erzeugt
die Schlüssel und schreibt sie direkt in die `.env` – der geheime Schlüssel wird dabei
**nicht** angezeigt:

```bash
cd ~/gravaix/infra && docker compose run --rm --no-deps -T worker node -e "const k=require('web-push').generateVAPIDKeys();console.log('VAPID_PUBLIC_KEY='+k.publicKey);console.log('VAPID_PRIVATE_KEY='+k.privateKey);console.log('VAPID_SUBJECT=mailto:info@gravaix.de')" > /tmp/vapid && grep -v '^VAPID_' .env > .env.neu && cat /tmp/vapid >> .env.neu && rm /tmp/vapid && mv .env.neu .env && chmod 600 .env && grep -c '^VAPID_' .env
```

Es muss **3** herauskommen. Dann Cockpit und Worker neu starten:

```bash
cd ~/gravaix/infra && docker compose up -d cockpit worker
```

Die Schlüssel nicht wieder ändern: Neue Schlüssel melden alle Geräte ab (dann einfach
neu einschalten, siehe unten).

## 2. iPhone: Cockpit auf den Home-Bildschirm

Mitteilungen gehen am iPhone nur, wenn das Cockpit als App auf dem Home-Bildschirm liegt
(ab iOS 16.4).

1. In **Safari** `cockpit.gravaix.de` öffnen.
2. Unten auf **Teilen** (Quadrat mit Pfeil) → **Zum Home-Bildschirm** → **Hinzufügen**.
3. Das Cockpit über das neue goldene **G**-Symbol öffnen und anmelden (mit
   Zwei-Faktor-Code – die App hat ihre eigene Anmeldung).
4. **Mehr → Einstellungen → Mitteilungen → „Auf diesem Gerät einschalten“** →
   bei der Frage **Erlauben** tippen.
5. **„Probe-Mitteilung schicken“** – sie sollte sofort erscheinen.

Am Mac/PC geht das genauso im Browser (Chrome, Edge, Safari, Firefox), ohne Home-Bildschirm.

## Einstellen

Unter **Einstellungen → Mitteilungen** schaltest du pro Gerät einzeln ein oder aus, was
kommen soll (Anfragen, Pakete, Deadlines, Freigaben). Darunter stehen alle Geräte mit
Mitteilungen (altes iPhone → „Entfernen“) und die letzten verschickten Hinweise.

Im Worker-Log (Server, Ordner `infra`: `docker compose logs --tail 50 worker`) steht z. B.
„Push-Hinweise: ok – 2 Hinweise an 1 Gerät geschickt“.

## Wenn nichts ankommt

- iPhone: **Einstellungen → Mitteilungen → Cockpit** – Mitteilungen erlauben, Fokus/„Nicht
  stören“ prüfen.
- Im Cockpit: ausschalten und wieder einschalten, dann Probe schicken.
- Steht unter Mitteilungen „Auf dem Server noch nicht eingerichtet“: Schritt 1 fehlt.

## Ausschalten (für alle)

Die drei `VAPID_`-Zeilen aus `infra/.env` löschen und `docker compose up -d cockpit worker`.
