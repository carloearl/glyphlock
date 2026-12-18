import PaywallGuard from '@/components/PaywallGuard';
import SEOHead from '@/components/SEOHead';
import ImageLabLayout from '@/components/imageLab/ImageLabLayout';
import ForgeWorkspace from '@/components/imageLab/ForgeWorkspace';

export default function ImageGenerator() {
  return (
    <PaywallGuard serviceName="Quantum Image Forge" requirePlan="professional">
      <SEOHead title="Quantum Image Forge | GlyphLock" description="Create visual assets with prompt presets, private reference inputs, batch rendering, and a reusable creation history." keywords="Quantum Image Forge, GlyphLock, image generation, reference images, visual assets" url="/imagegenerator" />
      <ImageLabLayout><ForgeWorkspace /></ImageLabLayout>
    </PaywallGuard>
  );
}
