# Dishwasher Status Card

A custom Lovelace card for Home Assistant that shows an appliance's running
status, current program, a "just finished" badge, and a progress bar with
remaining time — all in a compact tile. Works for any appliance (dishwasher,
washing machine, dryer, etc.), not just dishwashers.

This card was ported from a `custom:button-card` template into a
standalone, dependency-free custom card, so it installs cleanly through
HACS and doesn't require the `button-card` integration.

## Installation

### Option A — HACS (recommended)

1. Push the contents of this folder to a GitHub repository (public).
2. In Home Assistant, go to **HACS → Frontend → ⋮ (top right) → Custom repositories**.
3. Add your repository URL, category **Lovelace**.
4. Find **Dishwasher Status Card** in HACS and click **Download**.
5. Restart Home Assistant frontend cache (or reload) if the card doesn't show
   up right away.

If you later publish to the default HACS store, users can just search for
"Dishwasher Status Card" in HACS without adding a custom repository.

### Option B — Manual

1. Copy `dishwasher-status-card.js` into `<config>/www/dishwasher-status-card.js`.
2. Go to **Settings → Dashboards → ⋮ → Resources** and add:
   - URL: `/local/dishwasher-status-card.js`
   - Resource type: `JavaScript Module`
3. Refresh your browser.

## Usage

Add the card via the dashboard UI ("Add Card" → search "Dishwasher Status
Card") or in YAML mode:

```yaml
type: custom:dishwasher-status-card
entity: binary_sensor.geschirrspuler_running
name: Geschirrspüler
icon: mdi:dishwasher
program_entity: sensor.geschirrspuler_program
done_at_entity: sensor.geschirrspuler_time_done_readable
progress_entity: sensor.geschirrspuler_progress
remaining_entity: sensor.geschirrspuler_time_remaining_readable
uptime_entity: sensor.uptime
```

### Options

| Name                  | Type    | Default              | Description |
|------------------------|---------|-----------------------|-------------|
| `entity`               | string  | **required**          | A `binary_sensor` (or any on/off entity) representing whether the appliance is running. |
| `name`                 | string  | `Dishwasher`           | Card title. |
| `icon`                 | string  | `mdi:dishwasher`       | Icon shown in the circle. |
| `program_entity`       | string  | *(none)*               | Entity whose state shows the current program/cycle name while running. |
| `done_at_entity`       | string  | *(none)*               | Entity whose state shows the estimated completion time while running. |
| `progress_entity`      | string  | *(none)*               | Entity (0–100) driving the progress bar fill while running. |
| `remaining_entity`     | string  | *(none)*               | Entity whose state shows remaining time, displayed on the progress bar. |
| `uptime_entity`        | string  | *(none)*               | e.g. `sensor.uptime`. Used to avoid showing a stale "Done" badge right after Home Assistant restarts. |
| `done_window_minutes`  | number  | `60`                   | How long after turning off the "Done" badge/label stays visible. |
| `color_running`        | string  | `#44739e`              | Accent color while running (icon + progress bar). |
| `color_done`           | string  | `#4caf50`              | Accent color for the "just finished" state. |
| `color_idle`           | string  | `#9e9e9e`              | Accent color when idle/off (outside the done window). |
| `tap_action`           | boolean | `true`                 | Tap the card to open the entity's more-info dialog. |

## Notes

- Only `entity` is required — all other entities are optional and simply
  hide their related UI piece if not configured.
- Colors accept any hex color (`#rrggbb` or `#rgb`).
