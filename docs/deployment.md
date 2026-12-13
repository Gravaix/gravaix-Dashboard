# Automatische Updates (Deployment)

Der Server schaut **alle 5 Minuten** auf GitHub nach, ob es auf `main` eine neue
Version gibt. Wenn ja, spielt er sie selbst auf. Du musst nach einem Merge auf
GitHub nichts mehr auf dem Server tun (außer neue Einträge in `infra/.env`,
wenn ein Feature das braucht – das sage ich dir dann).

Ablauf bei einer neuen Version (`infra/deploy.sh`):

1. Backup der Datenbank (wie das nächtliche, inkl. Kopie nach Frankfurt)
2. Neue Version holen
3. Container neu bauen und starten – scheitert der Build, läuft die alte Version weiter
4. Prüfen, ob `cockpit.gravaix.de` wieder antwortet

GitHub hat dabei **keinen Zugang zum Server** – der Server holt sich die Updates selbst.

## Einmalig einrichten (auf dem Server)

```bash
(crontab -l 2>/dev/null | grep -v gravaix/infra/deploy.sh; echo "*/5 * * * * $HOME/gravaix/infra/deploy.sh >> $HOME/deploy.log 2>&1") | crontab -
crontab -l
```

Es sollten zwei Zeilen erscheinen: das Backup (`30 3 * * *`) und das Update (`*/5 * * * *`).

## Nachsehen, was passiert ist

```bash
tail -n 20 ~/deploy.log
```

Steht dort nichts Neues, gab es auch keine neue Version – das Skript schreibt nur,
wenn es etwas tut.

## Wenn ein Update fehlschlägt

Im Log steht `ABBRUCH`, `FEHLER` oder `WARNUNG` mit dem Grund. Die fehlgeschlagene
Version wird **nicht** alle 5 Minuten neu versucht (sonst entstünden dauernd Backups).
Die nächste neue Version auf GitHub wird wieder normal aufgespielt.

Dieselbe Version nochmal versuchen (z. B. nach einem Netzwerkproblem):

```bash
~/gravaix/infra/deploy.sh --erneut
```

Bei Fehlern: die letzten Zeilen aus `~/deploy.log` an Claude schicken.

## Hintergrund-Worker

Neben dem Cockpit läuft ein zweiter Container `worker` (gleiches Programm, ohne Webseite).
Er sucht alle 10 Minuten im Postfach nach Rechnungs-PDFs (Ordner „4 Rechnungen“ und
Rechnungen im Posteingang) und gleicht alle 6 Stunden die Kalender ab. Jeden Morgen
ab 6 Uhr schreibt er einen Eintrag „Gravaix heute“ (was heute zu tun ist) in den
Kalender „Termine“, mit Erinnerung um 7:30 Uhr. Außerdem sortiert er alle 10 Minuten
den Posteingang nach den Mail-Regeln, die du übernommen hast (siehe `docs/mails.md`).
Ist ein Anthropic-Schlüssel eingetragen, lässt er neue Mails alle 10 Minuten von Claude
auf Kundenanfragen prüfen (siehe `docs/ki-einrichten.md`).
Mails werden dabei **nie gelöscht und nie gesendet** – der Worker hat keine
Zugangsdaten zum Senden.

Ob er läuft, steht im Cockpit unter **Belege für Lexware** (unten „Hintergrund-Worker“).
Auf dem Server (im Ordner `~/gravaix/infra`):

```bash
docker compose logs --tail 50 worker
```

Neu starten:

```bash
docker compose restart worker
```

## Wichtig

- Auf dem Server **keine Dateien im Repo-Ordner `~/gravaix` von Hand ändern**
  (außer `infra/.env`). Sonst bricht das Update zur Sicherheit ab.
- Ausschalten (z. B. für Wartung): Zeile mit `deploy.sh` entfernen mit
  `crontab -l | grep -v gravaix/infra/deploy.sh | crontab -`
