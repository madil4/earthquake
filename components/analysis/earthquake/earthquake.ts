import { html } from "lit-html";
import { live } from "lit-html/directives/live.js";
import elCentroCsv from "./elCentro.csv?raw";

type EarthquakeSignalId =
  | "strong-sine"
  | "short-pulse"
  | "el-centro";

export type EarthquakeParams = {
  signalId: EarthquakeSignalId;
  accelerationHistory: string;
  timeStep: number;
};

type EarthquakeSignalPreset = {
  id: EarthquakeSignalId;
  name: string;
  accelerationHistory: string;
  timeStep: number;
};

const EARTHQUAKE_SIGNAL_PRESETS: EarthquakeSignalPreset[] = [
  {
    id: "el-centro",
    name: "El Centro",
    accelerationHistory: normalizeAccelerationCsv(elCentroCsv),
    timeStep: 0.02,
  },
  {
    id: "strong-sine",
    name: "Sine",
    accelerationHistory: getSinusoidalTimeHistory({
      period: 1.4,
      amplitude: 4,
      duration: 10,
      increment: 0.05,
    }),
    timeStep: 0.05,
  },
  {
    id: "short-pulse",
    name: "Pulse",
    accelerationHistory: getPulseTimeHistory({
      start: 1.25,
      duration: 1.5,
      amplitude: 5,
      totalDuration: 10,
      increment: 0.05,
    }),
    timeStep: 0.05,
  },
];

const DEFAULT_SIGNAL = EARTHQUAKE_SIGNAL_PRESETS[0];

export const defaultEarthquakeParams: EarthquakeParams = {
  signalId: DEFAULT_SIGNAL.id,
  accelerationHistory: DEFAULT_SIGNAL.accelerationHistory,
  timeStep: DEFAULT_SIGNAL.timeStep,
};

export const earthquakeTemplate = {
  name: "Earthquake",
  // No geometryKind: earthquake is not attached to geometry (geometry stays []).
  defaultParams: defaultEarthquakeParams,

  getParamsTemplate: ({ params }: { params: { val: EarthquakeParams } }) => {
    return html`
      <div>
        <label>Signal:</label>
        <select
          .value=${live(params.val.signalId ?? DEFAULT_SIGNAL.id)}
          @change=${(e: Event) => {
            const signalId = (e.target as HTMLSelectElement)
              .value as EarthquakeSignalId;
            const preset =
              EARTHQUAKE_SIGNAL_PRESETS.find((p) => p.id === signalId) ??
              DEFAULT_SIGNAL;
            params.val = {
              ...params.val,
              signalId: preset.id,
              accelerationHistory: preset.accelerationHistory,
              timeStep: preset.timeStep,
            };
          }}
        >
          ${EARTHQUAKE_SIGNAL_PRESETS.map(
            (preset) => html`
              <option value=${preset.id}>${preset.name}</option>
            `,
          )}
        </select>
      </div>
    `;
  },
};

function getSinusoidalTimeHistory({
  period,
  amplitude,
  duration,
  increment,
}: {
  period: number;
  amplitude: number;
  duration: number;
  increment: number;
}): string {
  let history = "";
  const numSteps = Math.floor(duration / increment);

  for (let i = 0; i <= numSteps; i++) {
    const currTime = i * increment;
    const val = Math.sin((currTime / period) * 2 * Math.PI) * amplitude;
    history += `${parseFloat(currTime.toFixed(10))},${val}\n`;
  }

  return history;
}

function getPulseTimeHistory({
  start,
  duration,
  amplitude,
  totalDuration,
  increment,
}: {
  start: number;
  duration: number;
  amplitude: number;
  totalDuration: number;
  increment: number;
}): string {
  let history = "";
  const numSteps = Math.floor(totalDuration / increment);
  const end = start + duration;

  for (let i = 0; i <= numSteps; i++) {
    const currTime = i * increment;
    let val = 0;

    if (currTime >= start && currTime <= end) {
      const t = (currTime - start) / duration;
      val = Math.sin(t * Math.PI) * amplitude;
    }

    history += `${parseFloat(currTime.toFixed(10))},${val}\n`;
  }

  return history;
}

function normalizeAccelerationCsv(csv: string): string {
  return csv
    .trim()
    .split(/\r?\n/)
    .filter((line) => {
      const [, accel] = line.split(",");
      return !Number.isNaN(Number.parseFloat(accel));
    })
    .join("\n");
}
