import ForgeWorkspace from '@/components/imageLab/ForgeWorkspace';
import PaywallGuard from '@/components/PaywallGuard';

export default function ForgeTab() {
  return <PaywallGuard serviceName="Quantum Image Forge" requirePlan="professional"><ForgeWorkspace embedded /></PaywallGuard>;
}
