import { Sparkles, Bot, QrCode, Gauge, ShieldCheck, FileSignature, Workflow, Image, Music2, Building2, DollarSign, Radio, BookOpen, Upload } from 'lucide-react';
import { LAYERS, PRODUCTS, getProduct } from '@/lib/ontology/catalog';

const layerIcons = { CREATE: Sparkles, INTELLIGENCE: Bot, VERIFY: QrCode, OPERATE: Gauge, PROTECT: ShieldCheck, GOVERN: FileSignature, CONNECT: Workflow };
const colors = { CREATE: '#d946ef', INTELLIGENCE: '#818cf8', VERIFY: '#22d3ee', OPERATE: '#38bdf8', PROTECT: '#f43f5e', GOVERN: '#f59e0b', CONNECT: '#10b981' };
const productIcons = { nups: Building2, dce: FileSignature, qrstudio: QrCode, imagelab: Image, glyphbot: Bot, financial: DollarSign, djmixer: Music2, security: Radio, governance: ShieldCheck, sdkdocs: BookOpen, services: Workflow, media: Upload, securitytools: ShieldCheck };
export const layers = LAYERS.map(layer => ({ ...layer, icon: layerIcons[layer.id], color: colors[layer.id], summary: layer.description }));
export const modules = PRODUCTS.map(product => ({ name: product.name, icon: productIcons[product.key], layer: product.layer, status: product.kind.toUpperCase(), route: product.route.slice(1), action: 'EXPLORE ' + product.name.toUpperCase(), what: product.description, capabilities: product.capabilities, connects: product.related.map(key => getProduct(key).name), evidence: product.scopeNote }));
