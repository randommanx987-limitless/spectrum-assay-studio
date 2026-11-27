import { Beaker, FlaskConical, Flame, Waves } from "lucide-react";
import type { AnalysisModule } from "./types";
import { DissolutionWorkspace, HplcWorkspace } from "@/components/analyses/workspaces";
import UvVisModule from "@/components/analyses/UvVisModule";
import DscModule from "@/components/analyses/DscModule";

/** Single source of truth for analytical techniques. Order = navigation order. */
export const MODULES: AnalysisModule[] = [
  {
    id: "hplc",
    name: "HPLC Analysis",
    shortName: "HPLC",
    category: "Chromatography",
    status: "available",
    icon: FlaskConical,
    description: "Pigment dataset report plus an assay calculator: calibration, LOD/LOQ and % label claim.",
    inputs: ["CSV/TSV: role (standard|sample), id, conc_ug_ml, area"],
    outputs: ["Calibration slope, intercept, R²", "LOD / LOQ", "% label claim per injection", "Replicate RSD"],
    component: HplcWorkspace,
  },
  {
    id: "dissolution",
    name: "Dissolution Testing",
    shortName: "Dissolution",
    category: "Performance",
    status: "available",
    icon: Beaker,
    description: "Dissolution-rate dataset report plus release profiles, DE, MDT, kinetic models and f2.",
    inputs: ["CSV/TSV: batch, vessel, time_min, conc_ug_ml"],
    outputs: ["Mean ± SD profile", "DE, MDT, t50/t80", "Kinetic model fits", "f2 similarity"],
    component: DissolutionWorkspace,
  },
  {
    id: "uv-vis",
    name: "UV–Visible Spectroscopy",
    shortName: "UV–Vis",
    category: "Spectroscopy",
    status: "available",
    icon: Waves,
    description: "Spectrophotometric pK2 report: temperature and salinity dependence and model residuals.",
    inputs: ["CSV: Target_Sp, Sp, Temperature, pK2_experimental, pK2_with_parameterization, pK2_residuals"],
    outputs: ["pK2 range", "Residual RMSE", "pK2 vs 1000/T fit per salinity"],
    component: UvVisModule,
  },
  {
    id: "dsc",
    name: "Thermal Analysis (DSC / TGA)",
    shortName: "DSC / TGA",
    category: "Thermal",
    status: "available",
    icon: Flame,
    description: "TGA/DSC report: mass-loss onset, DTG peak, residue and heat-flow events.",
    inputs: ["CSV: Time, Temperature, Weight_mg, Weight_pcnt, Heat_Flow"],
    outputs: ["T at 5% / 10% loss", "DTG peak", "Residue %", "Heat-flow extremes"],
    component: DscModule,
  },
];

export const getModule = (id: string) => MODULES.find((m) => m.id === id);
