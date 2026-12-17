import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Plan } from "@/features/plan/limits";
import { BlockList } from "@/ui/components/BlockList";
import { blockLimitProps } from "@/ui/components/UpgradeNote";

const render = (plan: Plan, items: string[]) =>
  renderToStaticMarkup(
    <BlockList
      inputLabel="Blocked sites"
      items={items}
      onChange={() => undefined}
      suggestions={["x.com"]}
      currentSite="y.com"
      {...blockLimitProps(plan, items.length)}
    />,
  );

const count = (html: string, needle: string) => html.split(needle).length - 1;

describe("BlockList on the free plan", () => {
  it("below the limit keeps the add controls and says the limit", () => {
    const html = render("free", ["a.com", "b.com"]);
    expect(html).toContain("<input");
    expect(html).toContain("Block y.com");
    expect(html).toContain('aria-label="Add x.com"');
    expect(html).toContain("The free plan blocks up to 3 sites.");
    expect(html).not.toContain("Upgrade");
  });

  it("at the limit swaps the add controls for the upgrade note", () => {
    const html = render("free", ["a.com", "b.com", "c.com"]);
    expect(html).not.toContain("<input");
    expect(html).not.toContain("Block y.com");
    expect(html).not.toContain('aria-label="Add x.com"');
    expect(html).toContain(
      "The free plan blocks up to 3 sites. Get Plover Pro for unlimited.",
    );
    expect(html).toContain(">Upgrade</button>");
    expect(count(html, "plover-blocklist-locked")).toBe(0);
  });

  it("over the limit locks the extra sites but still lets them be removed", () => {
    const html = render("free", ["a.com", "b.com", "c.com", "d.com", "e.com"]);
    expect(count(html, "plover-blocklist-locked")).toBe(2);
    expect(html).toContain("not blocked on the free plan");
    expect(html).toContain('aria-label="Remove e.com"');
    expect(html).toContain("The free plan blocks your first 3 sites.");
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
