import { browser } from "wxt/browser";
import { PRO_FEATURES } from "@/features/plan/limits";

type Feature = (typeof PRO_FEATURES)[number];

function featureHref(target: Feature["target"]): string | null {
  if (target === null) return null;
  if (target === "history") return browser.runtime.getURL("/task-history.html");
  return `#${target}`;
}

function FeatureWhere({ feature }: { feature: Feature }) {
  const href = featureHref(feature.target);
  if (!href) return <span>{feature.where}</span>;
  return (
    <a
      href={href}
      {...(feature.target === "history"
        ? { target: "_blank", rel: "noreferrer" }
        : {})}
    >
      {feature.where}
    </a>
  );
}

export function PlanFeatures({ title }: { title: string }) {
  return (
    <section className="plan-features" aria-label={title}>
      <h3 className="settings-subhead">{title}</h3>
      <ul>
        {PRO_FEATURES.map((feature) => (
          <li key={feature.name}>
            <span className="settings-title">{feature.name}</span>
            <FeatureWhere feature={feature} />
          </li>
        ))}
      </ul>
    </section>
  );
}
