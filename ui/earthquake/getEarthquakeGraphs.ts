import van, { type State } from "vanjs-core";
import type { ActiveAnalysis } from "../components/analysisList/getAnalysisList";
import "./styles.css";

interface EarthquakeGraphsProps {
  activeAnalysis: ActiveAnalysis;
  earthquakeTimes: State<number[]>;
  earthquakeGroundAcceleration: State<number[]>;
  earthquakeFrames: State<number[][]>;
  meshNodes: State<number[][]>;
  currentFrame: State<number>;
}

function getThemeColor(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();

  return value || fallback;
}

function drawGraph(
  canvas: HTMLCanvasElement,
  times: number[],
  values: number[],
  currentTime: number,
  yLabel: string,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const W = canvas.width;
  const H = canvas.height;
  const pad = { top: 10, right: 10, bottom: 28, left: 46 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const colors = {
    plotBg: getThemeColor("--bg-tertiary", "#2d2d2d"),
    border: getThemeColor("--border", "#3d3d3d"),
    text: getThemeColor("--text-secondary", "#b0b0b0"),
    accent: getThemeColor("--accent", "#4a9eff"),
    cursor: getThemeColor("--accent-active", "#ff6b6b"),
  };

  ctx.clearRect(0, 0, W, H);

  if (times.length < 2 || values.length < 2) return;

  const minX = times[0];
  const maxX = times[times.length - 1];
  const rawMinY = Math.min(...values);
  const rawMaxY = Math.max(...values);
  const yRange = rawMaxY - rawMinY || 1;
  const minY = rawMinY - yRange * 0.1;
  const maxY = rawMaxY + yRange * 0.1;

  const toSX = (t: number) => pad.left + ((t - minX) / (maxX - minX)) * plotW;
  const toSY = (v: number) =>
    pad.top + plotH - ((v - minY) / (maxY - minY)) * plotH;

  // Background
  ctx.fillStyle = colors.plotBg;
  ctx.fillRect(pad.left, pad.top, plotW, plotH);

  // Zero line
  if (minY < 0 && maxY > 0) {
    const y0 = toSY(0);
    ctx.strokeStyle = colors.border;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(pad.left, y0);
    ctx.lineTo(pad.left + plotW, y0);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Axes
  ctx.strokeStyle = colors.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad.left, pad.top);
  ctx.lineTo(pad.left, pad.top + plotH);
  ctx.lineTo(pad.left + plotW, pad.top + plotH);
  ctx.stroke();

  // Y-axis ticks and labels
  ctx.fillStyle = colors.text;
  ctx.font = "9px sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  const yTicks = 4;
  for (let i = 0; i <= yTicks; i++) {
    const v = minY + ((maxY - minY) * i) / yTicks;
    const sy = toSY(v);
    ctx.beginPath();
    ctx.moveTo(pad.left - 3, sy);
    ctx.lineTo(pad.left, sy);
    ctx.strokeStyle = colors.border;
    ctx.stroke();
    ctx.fillText(v.toFixed(2), pad.left - 5, sy);
  }

  // X-axis ticks and labels
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const xTicks = 4;
  for (let i = 0; i <= xTicks; i++) {
    const t = minX + ((maxX - minX) * i) / xTicks;
    const sx = toSX(t);
    ctx.beginPath();
    ctx.moveTo(sx, pad.top + plotH);
    ctx.lineTo(sx, pad.top + plotH + 3);
    ctx.strokeStyle = colors.border;
    ctx.stroke();
    ctx.fillStyle = colors.text;
    ctx.fillText(t.toFixed(1), sx, pad.top + plotH + 5);
  }

  // X-axis unit label — centered below tick numbers
  ctx.fillStyle = colors.text;
  ctx.font = "9px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("t (s)", pad.left + plotW / 2, pad.top + plotH + 17);

  // Y-axis label (rotated)
  ctx.save();
  ctx.translate(10, pad.top + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(yLabel, 0, 0);
  ctx.restore();

  // Data line
  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = 0; i < times.length; i++) {
    const sx = toSX(times[i]);
    const sy = toSY(values[i]);
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();

  // Cursor line at current time
  if (currentTime >= minX && currentTime <= maxX) {
    const cx = toSX(currentTime);
    ctx.strokeStyle = colors.cursor;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(cx, pad.top);
    ctx.lineTo(cx, pad.top + plotH);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

export function getEarthquakeGraphs({
  activeAnalysis,
  earthquakeTimes,
  earthquakeGroundAcceleration,
  earthquakeFrames,
  meshNodes,
  currentFrame,
}: EarthquakeGraphsProps): HTMLElement {
  const panel = document.createElement("div");
  panel.id = "earthquake-graphs";

  const label1 = document.createElement("div");
  label1.className = "eq-graph-label";
  label1.textContent = "Ground acceleration (m/s²)";

  const canvas1 = document.createElement("canvas");
  canvas1.className = "eq-graph";
  canvas1.width = 340;
  canvas1.height = 140;

  const label2 = document.createElement("div");
  label2.className = "eq-graph-label";
  label2.textContent = "Top node X-displacement (m)";

  const canvas2 = document.createElement("canvas");
  canvas2.className = "eq-graph";
  canvas2.width = 340;
  canvas2.height = 140;

  panel.append(label1, canvas1, label2, canvas2);

  van.derive(() => {
    const times = earthquakeTimes.val;
    const acc = earthquakeGroundAcceleration.val;
    const frames = earthquakeFrames.val;
    const nodes = meshNodes.val;
    const frame = currentFrame.val;
    const isEq =
      activeAnalysis.val === "earthquake" && times.length > 0;

    if (isEq) {
      panel.classList.add("visible");
    } else {
      panel.classList.remove("visible");
      return;
    }

    const currentTime = times[frame] ?? 0;

    // Ground motion graph
    drawGraph(canvas1, times, acc, currentTime, "a (m/s²)");

    // Top node X-displacement graph
    if (frames.length > 0 && nodes.length > 0) {
      const topIdx = nodes.reduce(
        (best, node, i) => (node[2] > nodes[best][2] ? i : best),
        0,
      );
      const originalX = nodes[topIdx][0];
      const displacements = frames.map((f) => f[topIdx * 3] - originalX);
      drawGraph(canvas2, times, displacements, currentTime, "ux (m)");
    }
  });

  return panel;
}
