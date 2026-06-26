// Positions are in meters and forces are in kilo-Newtons.
import van from "vanjs-core";
import {
  Components,
  ComponentsType,
  defaultEarthquakeParams,
  earthquakeTemplate,
  Geometry,
  getDesigns,
  getElementsProps,
  getLinearEarthquakePositions,
  getLoads,
  getMesh,
  getNodalMasses,
  getPositionsAndForcesCpp,
  getReactions,
  getReleases,
  getSupports,
  initPositionsAndForcesCpp,
  massSourceTemplate,
  Mesh,
  templates,
} from "@awatif/components";
import {
  ActiveAnalysis,
  AnalysisStatus,
  Display,
  getCanvas,
  getCanvasBar,
  getComponents,
  getDisplay,
  getEarthquakeGraphs,
  getLayout,
  getPlaybackBar,
  getViewer,
  setupUndo,
} from "@awatif/ui";
import { genericMember } from "./components/design/generic-member/genericMember";

await initPositionsAndForcesCpp();

templates.get(ComponentsType.ANALYSIS)?.set("earthquake", earthquakeTemplate);
templates.get(ComponentsType.ANALYSIS)?.set("mass-source", massSourceTemplate);
templates.get(ComponentsType.DESIGN)?.set("generic-member", genericMember);

const geometry: Geometry = {
  points: van.state(
    new Map([
      [1, [2.5, 0, 0]],
      [2, [7.5, 0, 0]],
      [3, [2.5, 0, 3]],
      [4, [7.5, 0, 3]],
      [5, [2.5, 0, 6]],
      [6, [7.5, 0, 6]],
      [7, [2.5, 0, 9]],
      [8, [7.5, 0, 9]],
    ]),
  ),
  lines: van.state(
    new Map([
      [1, [1, 3]],
      [2, [3, 5]],
      [3, [5, 7]],
      [4, [2, 4]],
      [5, [4, 6]],
      [6, [6, 8]],
      [7, [3, 4]],
      [8, [5, 6]],
      [9, [7, 8]],
    ]),
  ),
  selection: van.state(null),
  designs: van.state(new Map()),
};

const components: Components = van.state(
  new Map([
    [
      ComponentsType.SUPPORTS,
      [
        {
          name: "Fixed Base Supports",
          templateId: "point-support",
          geometry: [1, 2],
          params: { type: "fixed" },
        },
      ],
    ],
    [
      ComponentsType.MESH,
      [
        {
          name: "Frame Mesh",
          templateId: "line-mesh",
          geometry: [1, 2, 3, 4, 5, 6, 7, 8, 9],
          params: { divisions: 5 },
        },
      ],
    ],
    [
      ComponentsType.ANALYSIS,
      [
        {
          name: "Earthquake",
          templateId: "earthquake",
          geometry: [],
          params: defaultEarthquakeParams,
        },
        {
          name: "Floor 1 Mass Source",
          templateId: "mass-source",
          geometry: [3, 4],
          params: { mass: 7650 },
        },
        {
          name: "Floor 2 Mass Source",
          templateId: "mass-source",
          geometry: [5, 6],
          params: { mass: 7650 },
        },
        {
          name: "Floor 3 Mass Source",
          templateId: "mass-source",
          geometry: [7, 8],
          params: { mass: 7650 },
        },
      ],
    ],
    [
      ComponentsType.DESIGN,
      [
        {
          name: "Generic Members",
          templateId: "generic-member",
          geometry: [1, 2, 3, 4, 5, 6, 7, 8, 9],
          params: {},
        },
      ],
    ],
  ]),
);

const display: Display = {
  grid: {
    size: van.state(10),
    spacing: van.state(0.5),
  },
  displayScale: van.state(1),
  deformationScale: van.state(30),
  view2D: van.state(true),
  geometry: van.state(true),
  mesh: van.state(true),
  deformedShape: van.state(true),
  loads: van.state(true),
  supports: van.state(true),
  releases: van.state(true),
  lineIndex: van.state(false),
  pointIndex: van.state(false),
  orientation: van.state(false),
  extrude: van.state(false),
  pointResult: van.state("None"),
  lineResult: undefined,
  loadCase: undefined,
};

const mesh: Mesh = {
  nodes: van.state([]),
  elements: van.state([]),
  geometryMapping: van.state({
    pointToNodes: new Map(),
    lineToElements: new Map(),
  }),
  loads: van.state(new Map()),
  supports: van.state(new Map()),
  releases: van.state(new Map()),
  elementsProps: van.state(new Map()),
  positions: van.state([]),
  displacements: van.state([]),
  reactions: van.state([]),
  internalForces: van.state(new Map()),
};

const activeAnalysis: ActiveAnalysis = van.state("earthquake");
const analysisStatus: AnalysisStatus = van.state({ success: true });

const earthquakeFrames = van.state<number[][]>([]);
const earthquakeTimes = van.state<number[]>([]);
const earthquakeGroundAcceleration = van.state<number[]>([]);
const currentFrame = van.state(0);
const isPlaying = van.state(false);
const EARTHQUAKE_SIMULATION_DURATION_SECONDS = 8;

setupUndo({ geometry, components });

van.derive(() => {
  const assignedLineIds = new Set<number>();
  (components.val.get(ComponentsType.DESIGN) ?? []).forEach((component) =>
    component.geometry.forEach((id) => assignedLineIds.add(id)),
  );
  const unassignedLines = [...geometry.lines.val.keys()].filter(
    (id) => !assignedLineIds.has(id),
  );
  const warningPayload = unassignedLines.length > 0 ? { unassignedLines } : {};

  try {
    const meshData = getMesh({
      geometry: {
        points: geometry.points.val,
        lines: geometry.lines.val,
      },
      components: components.val,
      templates,
    });

    mesh.nodes.val = meshData.nodes;
    mesh.elements.val = meshData.elements;
    mesh.geometryMapping.val = meshData.geometryMapping;

    mesh.loads.val = getLoads({
      components: components.val,
      geometryMapping: mesh.geometryMapping.val,
      templates,
      activeLoadCase: display.loadCase?.val,
      nodes: mesh.nodes.val,
      elements: mesh.elements.val,
    });

    mesh.supports.val = getSupports({
      components: components.val,
      geometryMapping: mesh.geometryMapping.val,
      templates,
    });

    mesh.releases.val = getReleases({
      components: components.val,
      geometryMapping: mesh.geometryMapping.val,
      templates,
    });

    mesh.elementsProps.val = getElementsProps({
      components: components.val,
      geometryMapping: mesh.geometryMapping.val,
      templates,
      activeAnalysis: "linear",
    });

    if (activeAnalysis.val === "earthquake") {
      analysisStatus.val = { success: true, ...warningPayload };
      return;
    }

    const { positions, internalForces } = getPositionsAndForcesCpp(
      mesh.nodes.val,
      mesh.elements.val,
      mesh.loads.val,
      mesh.supports.val,
      mesh.elementsProps.val,
      mesh.releases.val,
    );

    mesh.positions.val = positions;
    mesh.internalForces.val = internalForces;
    mesh.reactions.val = getReactions(
      mesh.nodes.val,
      mesh.elements.val,
      mesh.internalForces.val,
      mesh.loads.val,
      mesh.supports.val,
    );

    analysisStatus.val = { success: true, ...warningPayload };
  } catch (e) {
    console.error(e);

    mesh.positions.val = [];
    mesh.displacements.val = [];
    mesh.reactions.val = [];
    mesh.internalForces.val = new Map();

    analysisStatus.val = { success: false, ...warningPayload };
  }
});

van.derive(() => {
  if (activeAnalysis.val !== "earthquake") return;

  const analysisComps = components.val.get(ComponentsType.ANALYSIS) ?? [];
  const eqComp = analysisComps.find(
    (component) => component.templateId === "earthquake",
  );
  if (!eqComp) return;

  const csv = (eqComp.params?.accelerationHistory ?? "") as string;
  const dt = (eqComp.params?.timeStep ?? 0.02) as number;
  if (dt <= 0) return;

  const maxEarthquakeSteps =
    Math.floor(EARTHQUAKE_SIMULATION_DURATION_SECONDS / dt) + 1;
  const simulationGroundAcc = parseGroundAcceleration(csv).slice(
    0,
    maxEarthquakeSteps,
  );
  if (simulationGroundAcc.length < 2) return;

  earthquakeGroundAcceleration.val = simulationGroundAcc;

  const nodalMasses = getNodalMasses({
    analysisComponents: analysisComps,
    pointToNodes: mesh.geometryMapping.val.pointToNodes,
  });

  if (nodalMasses.size === 0) {
    earthquakeFrames.val = [];
    earthquakeTimes.val = [];
    return;
  }

  try {
    const { frames, times } = getLinearEarthquakePositions({
      nodes: mesh.nodes.val,
      elements: mesh.elements.val,
      supports: mesh.supports.val,
      elementsProps: mesh.elementsProps.val,
      releases: mesh.releases.val,
      loads: mesh.loads.val,
      nodalMasses,
      groundAcceleration: simulationGroundAcc,
      dt,
    });
    earthquakeFrames.val = frames;
    earthquakeTimes.val = times;
    currentFrame.val = 0;
    isPlaying.val = false;
  } catch (e) {
    console.error("Earthquake solver error:", e);
  }
});

van.derive(() => {
  if (activeAnalysis.val !== "earthquake") return;
  const frames = earthquakeFrames.val;
  const frame = currentFrame.val;
  if (frames.length > 0 && frame < frames.length) {
    mesh.positions.val = frames[frame];
  }
});

let animTimer: ReturnType<typeof setInterval> | null = null;
van.derive(() => {
  if (animTimer !== null) {
    clearInterval(animTimer);
    animTimer = null;
  }

  if (!isPlaying.val || earthquakeFrames.val.length === 0) return;

  animTimer = setInterval(() => {
    const next = currentFrame.val + 1;
    if (next >= earthquakeFrames.val.length) {
      isPlaying.val = false;
    } else {
      currentFrame.val = next;
    }
  }, 50);
});

van.derive(() => {
  geometry.designs.val = getDesigns({
    mesh: {
      nodes: mesh.nodes.val,
      elements: mesh.elements.val,
      geometryMapping: mesh.geometryMapping.val,
      internalForces: mesh.internalForces.val,
    },
    components: components.val,
    templates,
    activeAnalysis: "linear",
  });
});

const componentsBarMode = van.state<ComponentsType | null>(null);
van.derive(() => {
  if (componentsBarMode.val === ComponentsType.LOADS) display.loads.val = true;
  if (componentsBarMode.val === ComponentsType.SUPPORTS) {
    display.supports.val = true;
  }
});

const canvas = van.state<HTMLDivElement | null>(null);
const canvasButton = van.state<string | null>(null);
van.derive(() => {
  canvasButton.val;
  display.lineIndex.val = false;
  canvas.val = null;
});

const earthquakeGraphs = getEarthquakeGraphs({
  activeAnalysis,
  earthquakeTimes,
  earthquakeGroundAcceleration,
  earthquakeFrames,
  meshNodes: mesh.nodes,
  currentFrame,
});

const displayPanel = document.createElement("div");
displayPanel.append(getDisplay({ display }), earthquakeGraphs);

const playbackBar = getPlaybackBar({
  currentFrame,
  isPlaying,
  activeAnalysis,
  totalFrames: van.derive(() => earthquakeFrames.val.length),
  times: earthquakeTimes,
});

document.body.append(
  getLayout({
    viewer: getViewer({
      geometry,
      mesh,
      components,
      display,
      templates,
      geometryEditable: false,
    }),
    display: displayPanel,
    header: [
      getCanvasBar({
        canvasButton,
        buttons: [],
      }),
    ],
    canvas: getCanvas({ canvas, canvasButton }),
    components: getComponents({
      geometry,
      components,
      componentsBarMode,
      templates,
      activeAnalysis,
      analysisStatus,
      display,
    }),
    footer: playbackBar,
  }),
);

function parseGroundAcceleration(csv: string): number[] {
  return csv
    .trim()
    .split(/\r?\n/)
    .map((line) => Number.parseFloat(line.split(",")[1]) || 0);
}
