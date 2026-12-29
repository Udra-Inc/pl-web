import { expect, it } from "vitest";
import { withGasMargin } from "./gas";

it("adds half to the estimate", () => {
  expect(withGasMargin(1_000_000n)).toBe(1_500_000n);
});
