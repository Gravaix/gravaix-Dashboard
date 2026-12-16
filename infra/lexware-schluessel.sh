#!/usr/bin/env bash
# Lexware-API-Schlüssel eintragen oder austauschen (auf dem Server, siehe docs/lexware.md).
# Die Eingabe bleibt unsichtbar. Der Schlüssel wird erst bei Lexware getestet und nur
# gespeichert, wenn er funktioniert. Es wird dabei kein Beleg gesendet.
set -euo pipefail
cd "$(dirname "$0")"
umask 077
[[ -f .env ]] || { echo "Hier fehlt die Datei infra/.env – bitte auf dem Server ausführen."; exit 1; }

read -rsp "Lexware-Schlüssel einfügen und Enter drücken (bleibt unsichtbar): " K; echo
K="$(printf '%s' "$K" | tr -d '[:space:]')"
if [[ ! "$K" =~ ^[A-Za-z0-9._~+/=-]{20,}$ ]]; then
  echo "Das sieht nicht nach einem Schlüssel aus. Es wurde nichts geändert – bitte noch mal starten."
  exit 1
fi

# Schlüssel über die Standardeingabe an curl, damit er nicht in der Prozessliste steht
CODE="$(printf 'header = "Authorization: Bearer %s"\n' "$K" \
  | curl -sS -K - -o /dev/null -w '%{http_code}' --max-time 30 -H 'Accept: application/json' https://api.lexware.io/v1/profile || true)"
case "$CODE" in
  200) echo "Lexware nimmt den Schlüssel an." ;;
  401) echo "Lexware kennt diesen Schlüssel nicht. Es wurde nichts geändert."; exit 1 ;;
  402|403) echo "Lexware lehnt ab (Fehler $CODE): Tarif XL oder Berechtigung fehlt. Es wurde nichts geändert."; exit 1 ;;
  *) echo "Lexware antwortet gerade nicht richtig (Fehler $CODE). Es wurde nichts geändert – später noch mal."; exit 1 ;;
esac

trap 'rm -f .env.neu' EXIT
grep -v '^LEXWARE_API_KEY=' .env > .env.neu || true
[[ -z "$(tail -c1 .env.neu)" ]] || echo >> .env.neu
printf 'LEXWARE_API_KEY=%s\n' "$K" >> .env.neu
mv .env.neu .env
unset K
echo "Gespeichert. Cockpit und Worker starten neu …"
docker compose up -d cockpit worker
echo "Fertig. Im Cockpit unter „Belege“ kannst du jetzt senden."
