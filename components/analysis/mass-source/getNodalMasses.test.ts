import { describe, expect, test } from "vitest";
import type { ComponentEntry } from "@awatif/components";
import { getNodalMasses } from "./getNodalMasses";

describe("getNodalMasses", () => {
  test("distributes each mass source total mass across its mapped nodes", () => {
    const analysisComponents: ComponentEntry[] = [
      {
        name: "Floor Mass",
        templateId: "mass-source",
        geometry: [3, 4],
        params: { mass: 7650 },
      },
    ];

    const pointToNodes = new Map([
      [3, [10]],
      [4, [11]],
    ]);

    const nodalMasses = getNodalMasses({
      analysisComponents,
      pointToNodes,
    });

    expect(nodalMasses.get(10)).toBeCloseTo(3825);
    expect(nodalMasses.get(11)).toBeCloseTo(3825);
  });

  test("does not double count duplicate mapped nodes within one mass source", () => {
    const analysisComponents: ComponentEntry[] = [
      {
        name: "Shared Node Mass",
        templateId: "mass-source",
        geometry: [3, 4],
        params: { mass: 1200 },
      },
    ];

    const pointToNodes = new Map([
      [3, [10]],
      [4, [10]],
    ]);

    const nodalMasses = getNodalMasses({
      analysisComponents,
      pointToNodes,
    });

    expect(nodalMasses.get(10)).toBeCloseTo(1200);
  });
});
