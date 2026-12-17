# Modern Zeitplan

Eine kompakte, moderne Home-Assistant-Karte zum Anzeigen und Einstellen eines Zeitplans mit vier `input_datetime`-Entitäten (nur Uhrzeit, `time-only`): **Werktag auf / zu** und **Wochenende auf / zu**. Im selben Design wie die *Modern Temperature Chart Card*, der *Modern Mehrfach-Dimm-Schalter*, der *Modern Mehrfach-Schalter* und der *Modern Rollo-Schalter*.

![Modern Zeitplan hell](https://raw.githubusercontent.com/timo-reuter/modern-zeitplan/main/modern-zeitplan-hell.png)
![Modern Zeitplan dunkel](https://raw.githubusercontent.com/timo-reuter/modern-zeitplan/main/modern-zeitplan-dunkel.png)

## Highlights

- **Kompaktes, flaches Layout:** Übersichtlich in zwei Gruppen (Werktag / Wochenende) ohne überflüssige Hero-Zeile oder Scrollflächen.
- **Pill-Stepper zur Schnelleinstellung:** Mit `−` und `+` direkt an jeder Uhrzeit lässt sich der Wert sofort in einstellbaren Schritten (`5`, `15` oder `30` Minuten) verschieben – inklusive sauberem Tageswechsel über Mitternacht.
- **Inline-24-h-Zeitwähler:** Ein Klick auf die Uhrzeit (`HH:MM`) öffnet einen schlanken Stunden-/Minutenwähler ohne Sekunden.
- **Saubere Steuerung:** Ruft ausschließlich `input_datetime.set_datetime` (nur `time`) auf – keine eigenen Timer, kein `setInterval`, keine Automationen.
- **Dark- & Light-Mode + UI-Editor:** Passt sich über Home-Assistant-Theme-Variablen an und bringt einen vollständigen visuellen Editor mit.

## Beispiel-Konfiguration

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