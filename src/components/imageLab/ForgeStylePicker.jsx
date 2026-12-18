import { FORGE_STYLES } from '@/components/imageLab/forgeGeneration';

export default function ForgeStylePicker({ selectedStyle, setSelectedStyle, disabled }) {
  return <fieldset disabled={disabled}>
    <legend className="mb-3 text-sm font-medium">Visual style</legend>
    <div className="flex flex-wrap gap-2">{FORGE_STYLES.map(({ id, label }) => <button key={id} type="button" aria-pressed={selectedStyle === id} onClick={() => setSelectedStyle(id)} className="forge-option px-3 py-2 text-xs">{label}</button>)}</div>
  </fieldset>;
}
