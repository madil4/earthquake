import { html } from "lit-html";
import { live } from "lit-html/directives/live.js";

export type MassSourceParams = {
  mass: number;
};

export const massSourceTemplate = {
  name: "Mass Source",
  geometryKind: "point",
  defaultParams: {
    mass: 1000,
  } as MassSourceParams,

  getParamsTemplate: ({ params }: { params: { val: MassSourceParams } }) => {
    return html`
      <div>
        <label>Mass (kg):</label>
        <input
          type="number"
          step="100"
          min="0"
          .value=${live(params.val.mass)}
          @input=${(e: Event) => {
            const mass = (e.target as HTMLInputElement).valueAsNumber;
            if (isNaN(mass) || mass < 0) return;
            params.val = { ...params.val, mass };
          }}
        />
      </div>
    `;
  },
};
