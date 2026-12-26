import { useCallback, useRef, useState } from 'react';
import SEOHead from '@/components/SEOHead';
import EclipseHero from '@/components/eclipse/EclipseHero';
import EclipseTrailer from '@/components/eclipse/EclipseTrailer';
import EclipseLine from '@/components/eclipse/EclipseLine';
import EclipseTitans from '@/components/eclipse/EclipseTitans';
import EclipseCaptures from '@/components/eclipse/EclipseCaptures';
import EclipseReturn from '@/components/eclipse/EclipseReturn';
import { SHARE_CARD } from '@/components/eclipse/eclipseData';
import '@/components/eclipse/eclipse.css';

/** Project Eclipse, the GlyphLock Games landing page. It opens at 12:04 and closes at 12:05. */
export default function Eclipse() {
  const trailer = useRef(null);
  const [sawIntro, setSawIntro] = useState(false);
  const markIntro = useCallback(() => setSawIntro(true), []);
  const watch = useCallback((seconds) => trailer.current?.play(seconds), []);
  return (
    <div className="eclipse-page">
      <SEOHead ogImage={SHARE_CARD} />
      <EclipseHero sawIntro={sawIntro} onSawIntro={markIntro} onTrailer={() => watch(0)} />
      <EclipseTrailer ref={trailer} />
      <EclipseLine onWatch={watch} />
      <EclipseTitans />
      <EclipseCaptures />
      <EclipseReturn sawIntro={sawIntro} />
    </div>
  );
}
