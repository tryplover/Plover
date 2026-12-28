import { describe, expect, it } from "vitest";
import {
  holdSites,
  removedButBlocked,
  sitesToBlock,
} from "@/features/blocking/held";

const THREE = ["a.com", "b.com", "c.com"];
const FIVE = [...THREE, "d.com", "e.com"];

describe("held sites", () => {
  it("still blocks a held site that left the list", () => {
    expect(sitesToBlock("paid", ["a.com"], ["b.com"])).toEqual([
      "a.com",
      "b.com",
    ]);
    expect(removedButBlocked("paid", ["a.com"], ["b.com"])).toEqual(["a.com"]);
  });

  it("adds newly blocked sites once", () => {
    expect(holdSites(["a.com"], ["a.com", "b.com"])).toEqual([
      "a.com",
      "b.com",
    ]);
  });

  it("does not let a free user swap in a fourth site", () => {
    expect(sitesToBlock("free", THREE, ["x.com", "a.com", "b.com"])).toEqual(
      THREE,
    );
  });

  it("keeps sites held through a downgrade and re-upgrade", () => {
    const held = holdSites([], sitesToBlock("paid", [], FIVE));
    expect(sitesToBlock("free", held, FIVE)).toEqual(THREE);
    const afterDowngrade = holdSites(held, sitesToBlock("free", held, []));
    expect(sitesToBlock("paid", afterDowngrade, [])).toEqual(FIVE);
  });
});
