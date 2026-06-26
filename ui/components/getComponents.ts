import van, { State } from "vanjs-core";
import { html, render } from "lit-html";
import {
  Geometry,
  Components,
  ComponentsType,
  ActiveComponent,
  templates as Templates,
} from "@awatif/components";
import { getList } from "./list/getList";
import { getParameters } from "./parameters/getParameters";
import { getComponentsBar } from "./componentsBar/getComponentsBar";
import { ActiveAnalysis } from "./analysisList/getAnalysisList";
import { AnalysisStatus } from "../analysisStatus/getAnalysisStatus";
import type { Display } from "../display/getDisplay";

import "./styles.css";

function getTypesForMode(mode: ComponentsType | null): {
  types: ComponentsType[];
  geometryKind: "point" | "line" | null;
} {
  switch (mode) {
    case ComponentsType.LOADS:
      return { types: [ComponentsType.LOADS], geometryKind: "point" };
    case ComponentsType.SUPPORTS:
      return { types: [ComponentsType.SUPPORTS], geometryKind: "point" };
    case ComponentsType.MESH:
      return { types: [ComponentsType.MESH], geometryKind: "line" };
    case ComponentsType.DESIGN:
      return { types: [ComponentsType.DESIGN], geometryKind: "line" };
    case ComponentsType.ANALYSIS:
      return { types: [ComponentsType.ANALYSIS], geometryKind: null };
    case ComponentsType.IMPERFECTIONS:
      return { types: [ComponentsType.IMPERFECTIONS], geometryKind: "line" };
    case ComponentsType.SPECIAL:
      return {
        types: [
          ComponentsType.MESH,
          ComponentsType.IMPERFECTIONS,
          ComponentsType.RELEASES,
        ],
        geometryKind: "line",
      };
    default:
      return { types: [], geometryKind: null };
  }
}

export function getComponents({
  geometry,
  components,
  componentsBarMode,
  templates,
  activeAnalysis,
  analysisStatus,
  display,
}: {
  geometry: Geometry;
  components: Components;
  componentsBarMode: State<ComponentsType | null>;
  templates?: typeof Templates;
  activeAnalysis?: ActiveAnalysis;
  analysisStatus?: AnalysisStatus;
  display?: Display;
}): HTMLElement {
  const container = document.createElement("div");
  const activeComponent = van.state<ActiveComponent>(null);
  const loadCase = display?.loadCase;

  const types = van.derive(() => getTypesForMode(componentsBarMode.val).types);
  const showStandardComponents = van.derive(
    () => componentsBarMode.val !== ComponentsType.ANALYSIS,
  );
  const earthquakeActiveComponent = van.derive<ActiveComponent>(() => {
    if (componentsBarMode.val !== ComponentsType.ANALYSIS) return null;

    const analysisComponents = components.val.get(ComponentsType.ANALYSIS) ?? [];
    const earthquakeIndex = analysisComponents.findIndex(
      (component) => component.templateId === "earthquake",
    );

    return earthquakeIndex === -1
      ? null
      : { type: ComponentsType.ANALYSIS, index: earthquakeIndex };
  });
  const geometryKind = van.derive(() => {
    const mode = componentsBarMode.val;
    const baseKind = getTypesForMode(mode).geometryKind;
    // TODO: extra logic due to inadequate data structure - the geometry kind should really be stored at the template level, not component type
    if (
      mode === ComponentsType.LOADS &&
      activeComponent.val !== null
    ) {
      const active = activeComponent.val;
      const templateId = (components.val.get(active.type) ?? [])[active.index]
        ?.templateId;
      const template = templates?.get(active.type)?.get(templateId);
      return (template?.geometryKind ?? baseKind) as "point" | "line" | null;
    }
    return baseKind;
  });

  const list = getList({
    types,
    geometryKind,
    geometry,
    components,
    activeComponent,
    templates,
    loadCase,
  });

  const parameters = getParameters({
    activeComponent,
    components,
    templates,
    activeAnalysis,
  });

  const earthquakeParameters = getParameters({
    activeComponent: earthquakeActiveComponent,
    components,
    templates,
    activeAnalysis,
  });

  const componentsBar = getComponentsBar({
    componentsBarMode,
    activeAnalysis,
    loadCase,
    analysisStatus,
    display,
  });

  const template = html`
    <div id="components">
      <div class="components-column">
        <div class="components-standard-slot">
          <div class="components-list-slot">${list}</div>
          ${parameters}
        </div>
        <div class="components-earthquake-slot">${earthquakeParameters}</div>
      </div>
      <div class="components-bar">${componentsBar}</div>
    </div>
  `;

  render(template, container);

  const element = container.firstElementChild as HTMLElement;
  const standardSlot = element.querySelector(
    ".components-standard-slot",
  ) as HTMLElement | null;
  const earthquakeSlot = element.querySelector(
    ".components-earthquake-slot",
  ) as HTMLElement | null;
  van.derive(() => {
    const showingStandardComponents = showStandardComponents.val;
    if (standardSlot) standardSlot.hidden = !showingStandardComponents;
    if (earthquakeSlot) earthquakeSlot.hidden = showingStandardComponents;
  });

  return element;
}
