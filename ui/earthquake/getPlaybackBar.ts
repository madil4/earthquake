import van, { type State } from "vanjs-core";
import { html, render } from "lit-html";
import { live } from "lit-html/directives/live.js";
import type { ActiveAnalysis } from "../components/analysisList/getAnalysisList";

export function getPlaybackBar({
  currentFrame,
  totalFrames,
  isPlaying,
  times,
  activeAnalysis,
}: {
  currentFrame: State<number>;
  totalFrames: State<number>;
  isPlaying: State<boolean>;
  times: State<number[]>;
  activeAnalysis: ActiveAnalysis;
}): HTMLElement {
  const container = document.createElement("div");
  container.id = "playback-bar";

  const template = () => {
    const visible =
      activeAnalysis.val === "earthquake" && totalFrames.val > 0;

    if (!visible) return html``;

    const n = totalFrames.val;
    const f = currentFrame.val;
    const t = times.val[f] ?? 0;
    const playing = isPlaying.val;

    return html`
      <div class="playback-inner">
        <button
          class="playback-btn"
          title=${playing ? "Pause" : "Play"}
          @click=${() => { isPlaying.val = !isPlaying.val; }}
        >
          ${playing ? "⏸" : "▶"}
        </button>
        <input
          type="range"
          class="playback-slider"
          min="0"
          max=${n - 1}
          .value=${live(f)}
          @input=${(e: Event) => {
            isPlaying.val = false;
            currentFrame.val = parseInt((e.target as HTMLInputElement).value, 10);
          }}
        />
        <span class="playback-time">t = ${t.toFixed(3)} s</span>
        <span class="playback-count">${f + 1} / ${n}</span>
      </div>
    `;
  };

  van.derive(() => { render(template(), container); });

  return container;
}
