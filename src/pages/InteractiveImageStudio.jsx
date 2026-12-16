import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import SEOHead from "@/components/SEOHead";
import EditorTab from "@/components/studio/EditorTab";
import VerifyTab from "@/components/studio/VerifyTab";
import { StudioProvider, useStudio } from "@/components/studio/state/StudioContext";
import HelpPanel from '@/components/global/HelpPanel';

function HotspotExample() {
  const [active,setActive] = useState(0);
  const spots = [
    ['Entry', 'Check in at the front desk.', 'left-[8%] top-[65%]'],
    ['Stage', 'Show the running order for tonight’s sets.', 'left-[34%] top-[15%]'],
    ['Lounge', 'Open the seating guide for this area.', 'right-[7%] top-[53%]']
  ];
  return <div className="rounded-2xl border border-slate-700 bg-slate-900 p-5">
    <p className="mb-4 font-semibold">Try the hotspots on this sample floor plan</p>
    <div className="relative aspect-[3/2] rounded-xl border border-cyan-700 bg-slate-950">
      <svg aria-hidden="true" className="absolute inset-0 h-full w-full" viewBox="0 0 300 200" fill="none" stroke="#387295" strokeWidth="2">
        <path d="M44 193H7V7h286v186H73M7 110h70v25m0 23v35M200 193v-86h32m23 0h38M95 7v46h108V7"/>
        {[30,68,232,270].map(x=><circle key={x} cx={x} cy="60" r="13"/>)}
        <path d="M110 120h60m-60 12h60m-60 12h60m-60 12h60"/>
      </svg>
      {spots.map(([name,,pos],i)=><button key={name} className={'absolute rounded-lg px-3 py-2 text-sm font-bold '+pos+(i===active?' bg-cyan-200 text-slate-950':' border border-cyan-400 bg-slate-900 text-white')} aria-pressed={i===active} onClick={()=>setActive(i)}>{name}</button>)}
    </div>
    <div className="mt-4 min-h-14 text-slate-300" aria-live="polite"><strong className="mr-2 text-cyan-200">{spots[active][0]}</strong>{spots[active][1]}</div>
  </div>;
}

function InteractiveImageStudioContent() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const { state, dispatch } = useStudio();

  useEffect(() => {
    (async () => {
      try {
        const isAuth = await base44.auth.isAuthenticated();
        if (isAuth) {
          const userData = await base44.auth.me();
          setUser(userData);
        } else {
          setUser(null);
        }
      } catch (error) {
        console.error("Auth error:", error);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleFinalizeSuccess = () => {
    dispatch({ type: "SET_TAB", tab: "verify" });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-cyan-400 mx-auto mb-4"></div>
          <p className="text-white/70">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) return (
    <section className="mx-auto grid max-w-6xl gap-10 px-6 py-16 text-white md:grid-cols-2 md:items-center">
      <div>
        <p className="font-mono text-sm uppercase tracking-widest text-cyan-300">Interactive Image Studio</p>
        <h1 className="my-5 text-4xl font-bold tracking-tight md:text-6xl">Turn a picture into a guide</h1>
        <p className="mb-8 text-lg leading-relaxed text-slate-300">Add links or notes to a poster, menu or floor plan. Sign in to upload an image, draw hotspots and save the design.</p>
        <button className="rounded-lg bg-cyan-200 px-5 py-3 font-bold text-slate-950 hover:bg-white" onClick={()=>base44.auth.redirectToLogin('/InteractiveImageStudio')}>Sign in to edit</button>
      </div>
      <HotspotExample/>
    </section>
  );

  return (
    <>
    <HelpPanel
      title="Interactive Studio Guide"
      sections={[
        {
          title: 'Getting Started',
          content: [
            { heading: 'What This Does', text: 'Create interactive images with clickable hotspots. Add hidden links, media, or actions to any image. Finalize to cryptographically secure the image and hotspot configuration.' },
            { heading: 'Add hotspots', text: 'Select Add Hotspot and drag a rectangle over the image. Select the region to edit its label and action.' }
            { heading: 'Add Hotspots', text: 'Click anywhere on the image. AI detects what you clicked and creates a bounding box. Set a URL or action for each hotspot.' }
          ]
        },
        {
            { heading: 'Actions', text: 'Choose a link, redirect, text, tooltip or event from the properties panel.' },
            { heading: 'Save and verify', text: 'Save your hotspots, then use Finalize & Hash. Review the recorded details in Verify.' }
            { heading: 'Finalize & Lock', text: 'Generates a cryptographic hash of the image + hotspot configuration. Once finalized, the image cannot be altered without invalidating the hash.' },
            { heading: 'Share Links', text: 'Create hosted share URLs or downloadable packages. Hotspots remain hidden until user hovers/taps. Clicks trigger the configured action.' }
          ]
        }
      ]}
    />
    <div className="min-h-screen bg-black text-white py-8">
      <SEOHead
        title="Interactive Image Studio | GlyphLock Security"
        description="Create cryptographically secured interactive images with hotspots, hashing, and verification."
      />

      <div className="container mx-auto px-4">
        <div className="mb-8 text-center relative">
          <div className="absolute inset-0 bg-gradient-to-b from-cyan-900/20 via-transparent to-transparent blur-3xl -z-10"></div>
          <h1 className="text-3xl md:text-5xl font-bold mb-3">
            <span className="text-white">Interactive </span>
            <span className="text-white">Image </span>
            <span className="bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">Studio</span>
          </h1>
          <p className="text-slate-300 text-base">Upload a picture, draw a hotspot, then choose what happens when someone taps it.</p>
        </div>

        <Tabs value={state.tab} onValueChange={(tab) => dispatch({ type: "SET_TAB", tab })} className="space-y-6">
          <TabsList className="glass-royal border-cyan-500/30 mx-auto flex w-fit">
            <TabsTrigger 
              value="editor" 
              className="data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-400 text-white"
            >
              Editor
            </TabsTrigger>
            <TabsTrigger 
              value="verify" 
              className="data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-400 text-white"
            >
              Verify
            </TabsTrigger>
          </TabsList>

          <TabsContent value="editor">
            <EditorTab user={user} onFinalizeSuccess={handleFinalizeSuccess} />
          </TabsContent>

          <TabsContent value="verify">
            <VerifyTab />
          </TabsContent>
        </Tabs>
      </div>
    </div>
    </>
  );
}

export default function InteractiveImageStudio() {
  return (
    <StudioProvider>
      <InteractiveImageStudioContent />
    </StudioProvider>
  );
}
