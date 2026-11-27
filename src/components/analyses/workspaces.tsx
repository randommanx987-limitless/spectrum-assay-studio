import type { ComponentType } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import HplcModule from "./HplcModule";
import DissolutionModule from "./DissolutionModule";
import PigmentReport from "./PigmentReport";
import CarbonateRatesReport from "./CarbonateRatesReport";

function Workspace({ report, reportLabel, calc, calcLabel }: { report: ComponentType; reportLabel: string; calc: ComponentType; calcLabel: string }) {
  const R = report, C = calc;
  return (
    <Tabs defaultValue="report">
      <TabsList className="mb-6 print:hidden"><TabsTrigger value="report">{reportLabel}</TabsTrigger><TabsTrigger value="calc">{calcLabel}</TabsTrigger></TabsList>
      <TabsContent value="report"><R /></TabsContent>
      <TabsContent value="calc"><C /></TabsContent>
    </Tabs>
  );
}

export function HplcWorkspace() {
  return <Workspace report={PigmentReport} reportLabel="Pigment dataset report" calc={HplcModule} calcLabel="Assay calculator" />;
}
export function DissolutionWorkspace() {
  return <Workspace report={CarbonateRatesReport} reportLabel="Dissolution rate report" calc={DissolutionModule} calcLabel="Release profile & f2" />;
}
