import { Activity, Beaker, FlaskConical, Flame, Ruler, Waves } from "lucide-react";
import type { AnalysisModule } from "./types";
import HplcModule from "@/components/analyses/HplcModule";
import DissolutionModule from "@/components/analyses/DissolutionModule";

/** Single source of truth for analytical techniques. Order = navigation order. */
export const MODULES: AnalysisModule[] = [
  {
    id: "hplc",
    name: "HPLC Assay",
    shortName: "HPLC",
    category: "Chromatography",
    status: "available",
    icon: FlaskConical,
    description: "Linear calibration, LOD/LOQ, back-calculated assay and % label claim with potency correction.",
    inputs: ["CSV/TSV: role (standard|sample), id, conc_ug_ml, area"],
    outputs: ["Calibration slope, intercept, R²", "LOD / LOQ", "% label claim per injection", "Replicate RSD"],
    component: HplcModule,
  },
  {
    id: "dissolution",
    name: "Dissolution Testing",
    shortName: "Dissolution",
    category: "Performance",
    status: "available",
    icon: Beaker,
    description: "Sampling-corrected release profiles, DE, MDT, kinetic models and f2 similarity with gates.",
    inputs: ["CSV/TSV: batch, vessel, time_min, conc_ug_ml"],
    outputs: ["Mean ± SD profile", "DE, MDT, t50/t80", "Kinetic model fits", "f2 similarity"],
    component: DissolutionModule,
  },
  {
    id: "uv-vis",
    name: "UV–Visible Spectroscopy",
    shortName: "UV–Vis",
    category: "Spectroscopy",
    status: "planned",
    icon: Waves,
    description: "Absorbance spectra, λmax detection and Beer–Lambert quantification.",
    inputs: ["CSV: wavelength_nm, absorbance"],
    outputs: ["λmax", "Beer–Lambert calibration", "Concentration from absorbance"],
  },
  {
    id: "ftir",
    name: "FTIR Spectroscopy",
    shortName: "FTIR",
    category: "Spectroscopy",
    status: "planned",
    icon: Activity,
    description: "Spectral overlay of drug, excipients and blends to screen for interactions.",
    inputs: ["CSV/JCAMP-DX: wavenumber_cm1, transmittance"],
    outputs: ["Peak table", "Spectral overlay", "Band shift comparison"],
  },
  {
    id: "dsc",
    name: "Differential Scanning Calorimetry",
    shortName: "DSC",
    category: "Thermal",
    status: "planned",
    icon: Flame,
    description: "Thermograms with onset, peak temperature and enthalpy of transitions.",
    inputs: ["CSV: temperature_c, heat_flow_mw"],
    outputs: ["Onset / peak temperature", "ΔH (J/g)", "Compatibility overlay"],
  },
  {
    id: "physical",
    name: "Physical Tests",
    shortName: "Physical QC",
    category: "Physical",
    status: "planned",
    icon: Ruler,
    description: "Hardness, friability, disintegration and weight variation.",
    inputs: ["CSV: test, unit_id, value"],
    outputs: ["Mean, SD, range", "Pharmacopoeial limit checks"],
  },
];

export const getModule = (id: string) => MODULES.find((m) => m.id === id);
