import React from 'react';
import { Code2, Database, FileCode2, Github, Blocks, Terminal, Cloud, Layers, Box } from 'lucide-react';
import PlatformStrip from './home/PlatformStrip';

const technologies = [
  [Blocks,'React'],[FileCode2,'TypeScript'],[Layers,'Tailwind CSS'],[Terminal,'Node.js'],[Box,'Vite'],
  [Code2,'JavaScript'],[Cloud,'Cloudflare'],[Database,'Supabase'],[Github,'GitHub']
];
export default function TechnologyMarquee() {
  return <PlatformStrip label="Technology" items={technologies} reverse/>;
}
