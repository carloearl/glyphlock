import React, { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import SEOHead from "../components/SEOHead";
import IndustryExplorer from "../components/about/IndustryExplorer";
import AboutHero from "../components/about/AboutHero";
import AboutSectionNav from "../components/about/AboutSectionNav";
import AboutOrigin, { ProofStrip } from "../components/about/AboutOrigin";
import AboutArchitecture from "../components/about/AboutArchitecture";
import TechnicalProofSystems from "../components/about/TechnicalProofSystems";
import ScenarioFlowExplorer from "../components/about/ScenarioFlowExplorer";
import NUPSOperatingProof from "../components/about/NUPSOperatingProof";
import FounderStoryLink from "../components/about/FounderStoryLink";
import {
  FinancialAccountability,
  TechnologyRecord,
  MaturityLedger,
  Leadership,
  FinalCTA,
} from "../components/about/AboutClosingSections";

export default function About() {
  const { hash, key } = useLocation();
  useEffect(() => {
    if (hash !== "#industries") return;
    const frame = requestAnimationFrame(() => document.getElementById("industries")?.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, [hash, key]);

  return (
    <>
      <SEOHead />
      <MotionConfig reducedMotion="user">
        <main id="about-top" className="min-h-screen overflow-x-clip bg-[#020407] text-white">
          <AboutHero />
          <AboutSectionNav />
          <ProofStrip />
          <IndustryExplorer />
          <AboutOrigin />
          <AboutArchitecture />
          <TechnicalProofSystems />
          <ScenarioFlowExplorer />
          <NUPSOperatingProof />
          <FinancialAccountability />
          <TechnologyRecord />
          <MaturityLedger />
          <FounderStoryLink />
          <Leadership />
          <FinalCTA />
        </main>
      </MotionConfig>
    </>
  );
}