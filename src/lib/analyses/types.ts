import type { ComponentType } from "react";
import type { LucideIcon } from "lucide-react";

/**
 * Contract every analytical technique implements. Add a new technique by
 * writing one module file and adding it to registry.ts — routing, navigation,
 * dashboard and the AI assistant pick it up automatically.
 */
export interface AnalysisModule {
  id: string; // URL slug, e.g. "uv-vis"
  name: string;
  shortName: string;
  category: "Chromatography" | "Performance" | "Spectroscopy" | "Thermal" | "Physical";
  status: "available" | "planned";
  icon: LucideIcon;
  description: string;
  /** Accepted file formats and the columns expected in them. */
  inputs: string[];
  /** Outputs the module will compute (shown on planned modules as a roadmap). */
  outputs: string[];
  component?: ComponentType;
}

/** Verified results a module publishes for reporting and the AI assistant. */
export interface EvidenceItem {
  id: string;
  label: string;
  value: number | string | boolean | null;
  unit?: string;
}

export interface ModuleEvidence {
  moduleId: string;
  title: string;
  updatedAt: string;
  dataset: "synthetic demo" | "imported file" | "reference dataset" | "manual measurements";
  items: EvidenceItem[];
  flags: string[];
  inputs?: Record<string, unknown>;
}
