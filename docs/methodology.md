# LNIMC methodology

How each number on the platform is produced. Code references are in brackets.

## 1. Kinds of information

Every event carries a `kind`, shown on the map, in tables and in the event window. The kinds are never merged.

| Kind               | Meaning                                                         | Source today                         |
| ------------------ | --------------------------------------------------------------- | ------------------------------------ |
| `observed`         | Seen by a satellite or sensor                                   | NASA FIRMS VIIRS hotspots            |
| `official-warning` | Issued by an official alerting system                           | GDACS (UN / European Commission JRC) |
| `forecast`         | LNIMC's own probabilistic outlook from weather and river models | Open-Meteo + Copernicus GloFAS       |
| `field-report`     | A team member's photo report, unverified                        | Voice assistant                      |
| `security`         | Security evidence from authorized logs                          | CSV/JSON import, Wazuh (next phase)  |
| `simulated`        | Demo scenario, only when Demo mode is on                        | Built-in samples                     |

On the map, observed events are solid dots, official warnings are dots with a white ring, and forecasts are dashed diamonds. Risk zones are shaded circles around warnings and forecasts: they show areas that could be affected, not areas where something was seen.

## 2. Fires: NASA FIRMS (`src/lib/sources/firms.ts`)

- The data is VIIRS S-NPP and NOAA-20 near-real-time detections for the last 48 hours. It covers Libya's bounding box, and each point is then checked against the Libya boundary polygon.
- Each detection gets an identifier made of the satellite, date, time and coordinates. The same detection therefore never appears twice.
- Detection time (`observedAt`) and import time (`importedAt`) are stored separately.
- FIRMS gives a confidence of low, nominal or high, and it is shown as-is.
- Severity rules:
  - Low confidence → **Low**.
  - Fire radiative power ≥ 50 MW → **High**.
  - Fire radiative power ≥ 10 MW, or high confidence → **Medium**.
  - Anything else → **Low**.
- A hotspot can also be a gas flare or another source of heat, so each one needs checking on the ground.

## 3. Official alerts: GDACS (`src/lib/sources/gdacs.ts`)

- The feed covers floods, wildfires, tropical cyclones, droughts and earthquakes from the last 30 days. An alert is kept if it names Libya (ISO3 `LBY`) or its centre falls inside the Libya boundary.
- Alert levels map to severity: Red → High, Orange → Medium, Green → Low. Each alert links to its GDACS report.

## 4. Weather and flood outlook (`src/lib/sources/forecast.ts`)

- **Inputs**
  - Open-Meteo forecast for 19 cities: current temperature, humidity, wind and pressure, plus 7 days of rain, rain probability, temperature and wind.
  - Copernicus GloFAS river discharge: the last 90 days and the next 7 days.
- **How the warning level works.** Each rule below sets a level. The city's level is the highest of them.
  - Rain in one day:
    - Medium: 10 mm or more.
    - High: 30 mm or more.
    - Critical: 60 mm or more.
    - If the model gives that rain less than a 30% chance, the level drops one step.
  - Rain over three days in a row:
    - High: 50 mm or more.
    - Critical: 100 mm or more.
  - Maximum wind:
    - Medium: 60 km/h or more.
    - High: 80 km/h or more.
    - Critical: 100 km/h or more.
  - Heat: 45 °C or more → High.
  - River discharge (counted only when the forecast peak is at least 5 m³/s):
    - Medium: forecast peak is 3 or more times the 95th percentile of the last 90 days.
    - High: the ratio is 5 or more and the peak is at least 20 m³/s.
    - River discharge alone never gives **Critical**, because GloFAS is coarse for Libya's wadis.
- The forecast records when it was issued and how long it is valid. On the map, only medium and higher levels appear, labelled "Model forecast (probabilistic)".

## 5. Cyber risk score (`src/lib/cyber/risk.ts`)

Risk of one event, from 0 to 100:

```
r = 100 × S × E × A × X × (1 − 0.6 × C)
```

| Factor | Meaning                                    | Values                                                                 |
| ------ | ------------------------------------------ | ---------------------------------------------------------------------- |
| S      | Severity                                   | Source severity ÷ 10. With only a label: High 0.8, Medium 0.5, Low 0.2 |
| E      | Reliability of the evidence                | Confirmed 1.0 · corroborated 0.8 · single source 0.6 · unverified 0.4  |
| A      | Importance of the asset                    | 1–5 → 0.2–1.0 (3 when unknown)                                         |
| X      | Exploitability                             | 0–1 → 0.5–1.0 (0.75 when unknown)                                      |
| C      | Effectiveness of controls already in place | 0–1 (0 when unknown)                                                   |

Overall risk:

```
R = 100 × (1 − Π(1 − rᵢ/100))
```

Each open incident adds to R, and R never goes above 100.

- Incidents closed by a person are not counted.
- The 24-hour and 7-day trends apply the same formula to the events in each window.
- With no events, the score is 0, never an invented value.
- When Wazuh is connected, it will provide severity (rule level), asset importance (from the device record) and evidence reliability (correlation between devices).

## 6. Refresh and source status (`src/lib/sources/live.functions.ts`)

- **Caching.** The server keeps each source for a set time before fetching it again: FIRMS 30 min, GDACS 30 min, forecasts 60 min. One failed request is retried once.
- **Browser refresh.** The browser asks for data every 5 minutes while the page is open, and updates the map without reloading.
- **Source status**
  - **Connected**: the latest request succeeded.
  - **Delayed**: the latest request failed, so the last successful data is shown with its time.
  - **Error**: no data at all.
  - **Disconnected**: the source isn't set up (for example, no key).
- A new high-severity observed event, official warning or forecast shows an on-screen alert and goes into the audit log. If the person has allowed it, the browser also sends a notification.
