import { describe, expect, test } from "vitest";
import type { Mesh } from "@awatif/components";
import { getLinearEarthquakePositions } from "./getLinearEarthquakePositions";

describe("getLinearEarthquakePositions", () => {
  const genericMemberProps = {
    elasticity: 32_836_000,
    area: 0.0625,
    momentInertiaZ: 0.00032552,
    momentInertiaY: 0.00032552,
    shearModulus: 0,
    torsionalConstant: 0,
  };

  test("converts kg times m/s2 to kN for earthquake inertia forces", () => {
    const nodes: Mesh["nodes"]["val"] = [
      [0, 0, 0],
      [0, 0, 3],
    ];
    const elements: Mesh["elements"]["val"] = [[0, 1]];
    const supports: Mesh["supports"]["val"] = new Map([
      [0, [true, true, true, true, true, true]],
    ]);
    const elementsProps: Mesh["elementsProps"]["val"] = new Map([
      [0, { ...genericMemberProps }],
    ]);

    const { frames } = getLinearEarthquakePositions({
      nodes,
      elements,
      loads: new Map(),
      supports,
      elementsProps,
      nodalMasses: new Map([[1, 1000]]),
      groundAcceleration: [0, 1],
      dt: 10,
    });

    const topXDisplacement = frames[1][3] - nodes[1][0];

    expect(topXDisplacement).toBeLessThan(-0.0007);
    expect(topXDisplacement).toBeGreaterThan(-0.001);
  });
});
