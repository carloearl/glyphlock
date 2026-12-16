import React from 'react';
import PlatformStrip from '@/components/home/PlatformStrip';

const integrations = [
  ['Oracle','oracle','Enterprise platform'],
  ['OPERA','oracle','Oracle OHIP · Hospitality'],
  ['Base44','','Application platform'],
  ['Stripe','stripe','Payments & payouts'],
  ['Claude','claude','AI assistant'],
  ['ChatGPT','openai','OpenAI · AI assistant'],
  ['Gemini','googlegemini','AI assistant'],
  ['Qwen','','AI assistant'],
  ['Copilot','githubcopilot','AI assistant'],
  ['Perplexity','perplexity','AI search'],
  ['GitHub','github','Source control'],
  ['J.P. Morgan','','Banking'],
  ['Chase','chase','Banking'],
  ['Cloudflare','cloudflare','Edge network'],
  ['Supabase','supabase','Data platform']
];

export default function FeaturedIntegrationsMarquee() {
  return <PlatformStrip label="Integrations" rows={[integrations]} featured />;
}
