import type { RoleplayPackage } from "@breatheco-de/roleplay-core";
import spinDiscovery from "../../../packages/fixtures/spin-discovery.json";
import meddicQualify from "../../../packages/fixtures/meddic-qualify.json";
import starBehavioral from "../../../packages/fixtures/star-behavioral.json";
import aiEngProjectStory from "../../../packages/fixtures/ai-eng-project-story.json";

export type DevPackageMeta = {
  id: string;
  title: string;
  methodologySlug: string;
  skillDomain: string;
  package: RoleplayPackage;
};

export const DEFAULT_PACKAGE_ID = "spin-discovery";

export const DEV_PACKAGES: DevPackageMeta[] = [
  {
    id: "spin-discovery",
    title: (spinDiscovery as RoleplayPackage).title,
    methodologySlug: "spin",
    skillDomain: "sales",
    package: spinDiscovery as RoleplayPackage,
  },
  {
    id: "meddic-qualify",
    title: (meddicQualify as RoleplayPackage).title,
    methodologySlug: "meddic",
    skillDomain: "sales",
    package: meddicQualify as RoleplayPackage,
  },
  {
    id: "star-behavioral",
    title: (starBehavioral as RoleplayPackage).title,
    methodologySlug: "star",
    skillDomain: "interview",
    package: starBehavioral as RoleplayPackage,
  },
  {
    id: "ai-eng-project-story",
    title: (aiEngProjectStory as RoleplayPackage).title,
    methodologySlug: "loprp",
    skillDomain: "interview",
    package: aiEngProjectStory as RoleplayPackage,
  },
];

const byId = new Map(DEV_PACKAGES.map((entry) => [entry.id, entry]));

export function getDevPackage(id: string | null | undefined): DevPackageMeta | undefined {
  if (!id) return undefined;
  return byId.get(id);
}

export function getDefaultDevPackage(): DevPackageMeta {
  return byId.get(DEFAULT_PACKAGE_ID)!;
}

export function isLocalHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1";
}
