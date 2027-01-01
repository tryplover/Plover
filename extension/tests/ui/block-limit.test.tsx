import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Plan } from "@/features/plan/limits";
import { BlockList } from "@/ui/components/BlockList";
import { blockLimitProps } from "@/ui/components/UpgradeNote";
import { DEFAULT_FOCUS } from "@/shared/local-parsers";

const render = (plan: Plan, items: string[], heldSites: string[] = []) =>
  renderToStaticMarkup(
    <BlockList
      inputLabel="Blocked sites"
      items={items}
      onChange={() => Promise.resolve("saved")}
      suggestions={["x.com"]}
      currentSite="y.com"
      {...blockLimitProps(plan, items, {
        ...DEFAULT_FOCUS,
        on: heldSites.length > 0,
        heldSites,
      })}
    />,
  );

const count = (html: string, needle: string) => html.split(needle).length - 1;

describe("BlockList on the free plan", () => {
  it("below the limit keeps the add controls and says the limit", () => {
    const html = render("free", ["a.com", "b.com"]);
    expect(html).toContain("<input");
    expect(html).toContain("Block y.com");
    expect(html).toContain('aria-label="Add x.com"');
    expect(html).toContain("Up to 3 sites on Free.");
    expect(html).not.toContain("Upgrade");
  });

  it("at the limit swaps the add controls for the upgrade note", () => {
    const html = render("free", ["a.com", "b.com", "c.com"]);
    expect(html).not.toContain("<input");
    expect(html).not.toContain("Block y.com");
    expect(html).not.toContain('aria-label="Add x.com"');
    expect(html).toContain("Free blocks up to 3 sites.");
    expect(html).toContain(">Upgrade</button>");
    expect(count(html, "plover-blocklist-locked")).toBe(0);
  });

  it("over the limit locks the extra sites but still lets them be removed", () => {
    const html = render("free", ["a.com", "b.com", "c.com", "d.com", "e.com"]);
    expect(count(html, "plover-blocklist-locked")).toBe(2);
    expect(html).toContain("not blocked on the free plan");
    expect(html).toContain('aria-label="Remove e.com"');
    expect(html).toContain("Free blocks your first 3 sites.");
  });
});

describe("BlockList on Pro", () => {
  it("has no limit, lock or upgrade note", () => {
    const html = render("paid", ["a.com", "b.com", "c.com", "d.com"]);
    expect(html).toContain("<input");
    expect(html).not.toContain("plover-blocklist-locked");
    expect(html).not.toContain("Upgrade");
    expect(html).not.toContain("free plan");
  });
});

describe("BlockList while focus holds removed sites", () => {
  it("shows a removed site as a row with no Remove button", () => {
    const html = render("paid", ["a.com"], ["a.com", "gone.com"]);
    expect(html).toContain("gone.com");
    expect(count(html, "Blocked until focus ends")).toBe(1);
    expect(html).not.toContain('aria-label="Remove gone.com"');
    expect(html).toContain('aria-label="Remove a.com"');
  });

  it("shows the row when the list itself is empty", () => {
    const html = render("paid", [], ["gone.com"]);
    expect(html).toContain("<ul");
    expect(html).toContain("Blocked until focus ends");
  });

  it("counts held rows toward the free limit but still says 3", () => {
    const full = render("free", ["a.com", "b.com"], ["gone.com"]);
    expect(full).not.toContain("<input");
    expect(full).toContain("Free blocks up to 3 sites.");
    expect(count(full, "plover-blocklist-locked")).toBe(0);

    const room = render("free", ["a.com"], ["gone.com"]);
    expect(room).toContain("<input");
    expect(room).toContain("Up to 3 sites on Free.");

    const over = render("free", ["a.com", "b.com", "c.com"], ["gone.com"]);
    expect(count(over, "plover-blocklist-locked")).toBe(1);
    expect(over).toContain("Free blocks your first 3 sites.");
  });

  it("locks the sites the worker leaves open, whatever the list order", () => {
    const html = render(
      "free",
      ["c.com", "d.com", "a.com"],
      ["a.com", "b.com", "c.com"],
    );
    const locked = html
      .split("<li")
      .filter((row) => row.includes("not blocked on the free plan"));
    expect(locked).toHaveLength(1);
    expect(locked[0]).toContain("d.com");
  });

  it("holds nothing once focus is off", () => {
    expect(
      blockLimitProps("free", [], {
        ...DEFAULT_FOCUS,
        heldSites: ["gone.com"],
      }).held,
    ).toEqual([]);
  });
});
