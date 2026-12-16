import React from 'react';
import { Database, Cloud, CreditCard, Github, Bot, Boxes, Sparkles, Brain, Code2 } from 'lucide-react';
import PlatformStrip from './PlatformStrip';

const integrations = [
  [Database,'Oracle OHIP'],[Boxes,'Base44'],[CreditCard,'Stripe'],[Bot,'OpenAI'],[Brain,'Claude'],
  [Sparkles,'Gemini'],[Github,'GitHub'],[Cloud,'Cloudflare'],[Code2,'Supabase']
];
export default function FeaturedIntegrationsMarquee() {
  return <PlatformStrip label="Integrations" items={integrations}/>;
}
