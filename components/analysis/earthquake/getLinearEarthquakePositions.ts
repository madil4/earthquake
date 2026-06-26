import { add, flatten, index, lup, lusolve, sparse, subset } from "mathjs";
import type { Mesh } from "../../data-model";
import { getGlobalStiffnessMatrix } from "../l-solver/helpers/getGlobalStiffnessMatrix";

const NEWTONS_PER_KILONEWTON = 1000;

// Linear earthquake solver using relative displacement:
//   M a + K u = F_static - M r_x ag(t)
// with backward Euler time integration:
//   a_{n+1} = (u_{n+1} - u_n - dt v_n) / dt^2
// The stiffness matrix is constant, so each time step solves the same
// effective matrix with a different right-hand side.
export function getLinearEarthquakePositions({
  nodes,
  elements,
  loads,
  supports,
  elementsProps,
  releases,
  nodalMasses,
  groundAcceleration,
  dt,
}: {
  nodes: Mesh["nodes"]["val"];
  elements: Mesh["elements"]["val"];
  loads: Mesh["loads"]["val"];
  supports: Mesh["supports"]["val"];
  elementsProps: Mesh["elementsProps"]["val"];
  releases?: Mesh["releases"]["val"];
  nodalMasses: Map<number, number>;
  groundAcceleration: number[];
  dt: number;
}): { frames: number[][]; times: number[] } {
  if (!nodes || !elements || nodes.length === 0 || elements.length === 0) {
    return { frames: [], times: [] };
  }
  if (groundAcceleration.length < 2 || dt <= 0)
    return { frames: [], times: [] };

  const dof = nodes.length * 6;
  const dt2 = dt * dt;
  const originalPositions = nodes.flat();
  const freeInd = getFreeIndices(supports, dof);
  const stiffnesses = getGlobalStiffnessMatrix(
    nodes,
    elements,
    elementsProps,
    dof,
    releases,
  );
  const appliedForces = getAppliedForces(loads, dof);

  const massDiag = new Array(dof).fill(0);
  nodalMasses.forEach((mass, nodeIdx) => {
    if (nodeIdx < nodes.length) {
      massDiag[nodeIdx * 6] += mass;
      massDiag[nodeIdx * 6 + 1] += mass;
      massDiag[nodeIdx * 6 + 2] += mass;
    }
  });

  const stiffnessFree = subset(stiffnesses, index(freeInd, freeInd)) as any;
  const forceStaticFree = subset(appliedForces, index(freeInd)) as any;
  const kLu = lup(sparse(stiffnessFree));

  const u = new Array(dof).fill(0);
  let uFree = solve(kLu, forceStaticFree);
  freeInd.forEach((gi, li) => (u[gi] = uFree[li]));

  const effectiveStiffness = freeInd.map((rowGi, row) =>
    freeInd.map((colGi, col) => {
      const inertia =
        row === col ? massDiag[rowGi] / dt2 / NEWTONS_PER_KILONEWTON : 0;
      return stiffnesses[rowGi][colGi] + inertia;
    }),
  );
  const effectiveLu = lup(sparse(effectiveStiffness));

  const frames: number[][] = [getPositions(originalPositions, u)];
  const times: number[] = [0];
  let vFree = new Array(freeInd.length).fill(0);

  for (let step = 1; step < groundAcceleration.length; step++) {
    const ag = groundAcceleration[step];
    const rhs = freeInd.map((gi, li) => {
      const earthquakeForce =
        gi % 6 === 0 ? (-massDiag[gi] * ag) / NEWTONS_PER_KILONEWTON : 0;
      const inertiaForce =
        (massDiag[gi] * (uFree[li] + dt * vFree[li])) /
        dt2 /
        NEWTONS_PER_KILONEWTON;
      return appliedForces[gi] + earthquakeForce + inertiaForce;
    });

    const nextUFree = solve(effectiveLu, rhs);
    vFree = nextUFree.map((ui, li) => (ui - uFree[li]) / dt);
    uFree = nextUFree;
    freeInd.forEach((gi, li) => (u[gi] = uFree[li]));

    frames.push(getPositions(originalPositions, u));
    times.push(step * dt);
  }

  return { frames, times };
}

function solve(lu: any, rhs: any): number[] {
  return (flatten(lusolve(lu, rhs)) as any).valueOf() as number[];
}

function getPositions(originalPositions: number[], displacements: number[]) {
  const translationalDisplacements = originalPositions.map((_, i) => {
    const nodeIdx = Math.floor(i / 3);
    const axis = i % 3;
    return displacements[nodeIdx * 6 + axis];
  });
  return add(originalPositions, translationalDisplacements) as number[];
}

function getFreeIndices(
  supports: Mesh["supports"]["val"] | undefined,
  dof: number,
): number[] {
  const fixed = new Set<number>();
  supports?.forEach((support, index) => {
    if (support[0]) fixed.add(index * 6);
    if (support[1]) fixed.add(index * 6 + 1);
    if (support[2]) fixed.add(index * 6 + 2);
    if (support[3]) fixed.add(index * 6 + 3);
    if (support[4]) fixed.add(index * 6 + 4);
    if (support[5]) fixed.add(index * 6 + 5);
  });

  return Array(dof)
    .fill(0)
    .map((_, i) => i)
    .filter((i) => !fixed.has(i));
}

function getAppliedForces(
  forcesInputs: Mesh["loads"]["val"] | undefined,
  dof: number,
): number[] {
  const forces: number[] = Array(dof).fill(0);
  forcesInputs?.forEach((force, index) => {
    forces[index * 6] = force[0];
    forces[index * 6 + 1] = force[1];
    forces[index * 6 + 2] = force[2];
    forces[index * 6 + 3] = force[3];
    forces[index * 6 + 4] = force[4];
    forces[index * 6 + 5] = force[5];
  });
  return forces;
}
