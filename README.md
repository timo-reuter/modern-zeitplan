# Modern Zeitplan

Eine schlanke, eigenständige Home-Assistant-Custom-Card zum Anzeigen und Bearbeiten von vier `input_datetime`-Entitäten (nur Uhrzeit, `time-only`). Gestaltet im einheitlichen Design-System der *Modern Temperature Chart Card*, des *Modern Mehrfach-Dimm-Schalters*, des *Modern Mehrfach-Schalters* und des *Modern Rollo-Schalters*.

![Modern Zeitplan hell](modern-zeitplan-hell.png)
![Modern Zeitplan dunkel](modern-zeitplan-dunkel.png)

## Funktionen

- **Vier Zeitpunkte, zwei Gruppen:** Klare Trennung zwischen Werktag (z. B. `Mo–Fr auf` / `Mo–Fr zu`) und Wochenende (z. B. `Sa–So auf` / `Sa–So zu`).
- **Direkte Schnelleinstellung (`−` / `+`):** Jede Uhrzeit besitzt kompakte Pill-Stepper mit einstellbarer Schrittweite (`step_minutes`: `5`, `15` oder `30` Minuten, auch `1–60` per YAML).
- **Inline-24-h-Zeitwähler:** Klick auf `HH:MM` öffnet direkt in der Zeile eine Auswahl für Stunden (`00–23`) und Minuten (`00–59`) ohne Sekunden.
- **Minimal & performant:** Keine eigenen Timer, kein `setInterval`, keine externen Abhängigkeiten und kein Cloud-Zugriff. Es wird ausschließlich `input_datetime.set_datetime` (nur `time`) aufgerufen.
- **Robust bei fehlenden Entitäten:** Nicht verfügbare (`unavailable`/`unknown`) Entitäten werden automatisch ausgegraut mit `–` dargestellt.
- **Dark & Light Mode:** Nutzt die Theme-Variablen von Home Assistant inklusive dezentem Ambient-Glow.
- **Visueller UI-Editor:** Titel, Akzentfarbe, Schrittweite, Kompakt-Modus sowie alle 4 Entitäten inklusive Label und Icon lassen sich direkt in der Oberfläche bearbeiten.

---

## Installation

### Über HACS (Empfohlen)

1. Öffne **HACS** in Home Assistant.
2. Klicke oben rechts auf das **Drei-Punkte-Menü** → **Benutzerdefinierte Repositories**.
3. Trage die Repository-URL ein:
   `https://github.com/timo-reuter/modern-zeitplan`
4. Wähle als Kategorie **Dashboard** und klicke auf **Hinzufügen**.
5. Suche in HACS nach **Modern Zeitplan**, installiere die Karte und lade den Browser neu.

### Manuelle Installation

1. Lade die Datei `modern-zeitplan.js` aus dem [neuesten Release](https://github.com/timo-reuter/modern-zeitplan/releases) herunter.
2. Lege sie in deinem Home-Assistant-Ordner unter `/config/www/modern-zeitplan.js` ab.
3. Füge unter **Einstellungen → Dashboards → Drei-Punkte-Menü → Ressourcen** eine neue Ressource hinzu:
   - **URL:** `/local/modern-zeitplan.js?v=1.0`
   - **Ressourcentyp:** `JavaScript-Modul`
4. Lade das Dashboard im Browser neu (`Strg + F5` bzw. `Cmd + Shift + R`).

---

## Konfiguration

```yaml
type: custom:modern-zeitplan
title: "Zeitplan"
accent_color: "#f97316"
step_minutes: 15
compact: true
entities:
  - entity: input_datetime.zeitplan_werktag_auf
    label: "Mo–Fr auf"
    icon: "mdi:weather-sunset-up"
  - entity: input_datetime.zeitplan_werktag_zu
    label: "Mo–Fr zu"
    icon: "mdi:weather-sunset-down"
  - entity: input_datetime.zeitplan_we_auf
    label: "Sa–So auf"
    icon: "mdi:weather-sunny"
  - entity: input_datetime.zeitplan_we_zu
    label: "Sa–So zu"
    icon: "mdi:weather-night"