import React, { lazy } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Bot, Building2, Image, QrCode, Layers, FileSignature, ShieldCheck, Code2, AudioLines, Wallet, ArrowUp } from 'lucide-react';
import SEOHead from '@/components/SEOHead';
import HeroSection from '@/components/home/HeroSection';
import FeaturedIntegrationsMarquee from '@/components/home/FeaturedIntegrationsMarquee';
import DeferredRender from '@/components/shared/DeferredRender';
import '@/components/home/product.css';

const SystemMap = lazy(() => import('@/components/home/InteractiveSystemMap'));
const TechnologyMarquee = lazy(() => import('@/components/TechnologyMarquee'));
const OnSiteServices = lazy(() => import('@/components/home/OnSiteServices'));
const WordOfTheDay = lazy(() => import('@/components/home/WordOfTheDay'));
const ServicesGrid = lazy(() => import('@/components/home/ServicesGrid'));

const products = [
  [Bot, 'GlyphBot', 'Plan a rollout, troubleshoot a scan or get a second look at code. Start with an editable question.', '/GlyphBot', 'Ask GlyphBot'],
  [Image, 'Interactive images', 'Turn a floor plan, poster or product photo into a guide. Draw hotspots, set their actions and review the result.', '/InteractiveImageStudio', 'Open image studio'],
  [QrCode, 'QR Studio', 'Create a code for a link, contact or event. Set the colors and check the preview before you print.', '/SecureQRStudio', 'Create a QR code'],
  [Layers, 'Steganography', 'Embed the text of a generated QR code in a PNG, or recover it from an original GlyphLock image.', '/SecureQRStudio?tab=stego', 'Hide or extract data'],
  [Building2, 'NUPS', 'Follow a shift from the first guest to the final count. See how the front door, staff and registers work together.', '/NUPSLanding', 'Explore NUPS'],
  [FileSignature, 'DCE', 'Trace a transaction back to the receipt, signed agreement and staff actions behind it.', '/DCE', 'Explore DCE'],
];
const more = [
  [Code2,'Developer docs','/SDKDocs'], [ShieldCheck,'Governance','/GovernanceHub'],
  [Image,'Image Lab','/ImageLab'], [Wallet,'Financial','/GlyphLockFinancial'],
  [AudioLines,'DJ Pro Mixer','/GlyphBotMixer'], [ShieldCheck,'Security operations','/SecurityOperationsCenter'],
];

export default function Home() {
  return (
    <div id="top" className="gl-products">
      <SEOHead />
      <HeroSection />
      <FeaturedIntegrationsMarquee />
      <section className="gp-wrap gp-section" id="platform-universe">
        <div className="gp-heading">
          <div><div className="gp-kicker">Product directory</div><h2>Choose a tool</h2></div>
          <Link className="gp-link" to="/Roadmap">Product timeline <ArrowRight size={17}/></Link>
        </div>
        <div className="gp-grid">
          {products.map(([Icon, title, detail, path, action], i) => (
            <Link key={path} id={i === 4 ? 'flagship' : undefined} to={path} className="gp-item">
              <div><Icon size={29} strokeWidth={1.6} /><span>0{i+1}</span></div>
              <h3>{title}</h3><p>{detail}</p>
              <strong>{action} <ArrowUpRight size={17}/></strong>
            </Link>
          ))}
        </div>
        <div className="gp-more">{more.map(([Icon, label, path]) => (
          <Link key={path} to={path}><Icon size={16}/>{label}</Link>
        ))}</div>
      </section>
      <section className="gp-venue" id="nups">
        <div className="gp-wrap gp-venue-inner">
          <div>
            <div className="gp-kicker">NUPS + DCE</div>
            <h2>From the door<br/>to closeout.</h2>
            <p>Run the shift in NUPS. Use DCE to review the records behind a sale, a payout or a disputed charge.</p>
            <div className="gp-buttons"><Link to="/NUPSLanding">See venue workflows <ArrowRight size={17}/></Link><Link to="/DCE">Explore DCE</Link></div>
          </div>
          <ol>
            {[
              ['Check in','Record admission, cover and referral details.'],
              ['Capture the agreement','Connect the amount, signature and receipt.'],
              ['Reconcile the shift','Compare the drawer count with recorded cash.'],
              ['Review evidence','Trace an exception back to the original event.']
            ].map(([title,detail],i)=><li key={title}><span>0{i+1}</span><div><b>{title}</b><p>{detail}</p></div></li>)}
          </ol>
        </div>
      </section>
      <details className="gp-wrap gp-map"><summary>Explore the interactive system map</summary><DeferredRender minHeight={320}><SystemMap /></DeferredRender></details>
      <details className="gp-wrap gp-map"><summary>On-site installation and support</summary><DeferredRender minHeight={300}><OnSiteServices /></DeferredRender></details>
      <div id="services"><DeferredRender minHeight={400}><ServicesGrid /></DeferredRender></div>
      <DeferredRender minHeight={96}><WordOfTheDay /></DeferredRender>
      <DeferredRender minHeight={90}><TechnologyMarquee /></DeferredRender>
      <section className="gp-wrap gp-section">
        <div className="gp-kicker">Custom software</div>
        <h2>What do you need to build?</h2>
        <div className="gp-buttons"><Link to="/Consultation?mode=build">Talk with GlyphLock <ArrowRight size={17}/></Link><Link to="/Services">All services</Link><a aria-label="Back to top" href="#top"><ArrowUp size={18}/></a></div>
      </section>
    </div>
  );
}
