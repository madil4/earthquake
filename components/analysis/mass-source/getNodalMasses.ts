import type { ComponentEntry } from "../../data-model";

export function getNodalMasses({
  analysisComponents,
  pointToNodes,
}: {
  analysisComponents: ComponentEntry[];
  pointToNodes: Map<number, number[]>;
}): Map<number, number> {
  const nodalMasses = new Map<number, number>();

  analysisComponents
    .filter((component) => component.templateId === "mass-source")
    .forEach((component) => {
      const mass = (component.params?.mass ?? 0) as number;
      const nodeIds = new Set<number>();

      component.geometry.forEach((pointId) => {
        (pointToNodes.get(pointId) ?? []).forEach((nodeId) =>
          nodeIds.add(nodeId),
        );
      });

      if (nodeIds.size === 0) return;

      const massPerNode = mass / nodeIds.size;
      nodeIds.forEach((nodeId) =>
        nodalMasses.set(nodeId, (nodalMasses.get(nodeId) ?? 0) + massPerNode),
      );
    });

  return nodalMasses;
}
