import React, { useState, useEffect } from 'react';
import { HelpCircle, X, ChevronRight, ChevronLeft, Sparkles, Target, CheckCircle2, Circle, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';

export default function HelpPanel({ title = "System Guide", sections = [], autoPopup = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [activeSection, setActiveSection] = useState(0);
  const [walkthroughMode, setWalkthroughMode] = useState(false);

  // Auto-popup on first visit OR keyboard shortcut
  useEffect(() => {
    let timer;
    if (autoPopup && sections.length > 0) {
      const hasSeenHelp = sessionStorage.getItem('glyphlock_help_seen');
      if (!hasSeenHelp) {
        timer = setTimeout(() => {
          setIsOpen(true);
          sessionStorage.setItem('glyphlock_help_seen', 'true');
        }, 2000);
      }
    }

    // Keyboard shortcut: ? to open help
    const handleKeyPress = (e) => {
      if (e.key === 'Escape') { setIsOpen(false); return; }
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target?.isContentEditable) {
        const target = e.target;
        if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') {
          e.preventDefault();
          setIsOpen(true);
        }
      }
    };

    document.addEventListener('keydown', handleKeyPress);
    return () => { clearTimeout(timer); document.removeEventListener('keydown', handleKeyPress); };
  }, [autoPopup, sections.length]);

  useEffect(() => {
    if (!isOpen) {
      setWalkthroughMode(false);
      setCurrentStep(0);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !walkthroughMode) return;
    
    const section = sections[activeSection];
    if (section?.content?.[currentStep]?.targetId) {
      const element = document.getElementById(section.content[currentStep].targetId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        element.classList.add('glyph-walkthrough-highlight');
      }
    }

    return () => {
      sections.forEach(s => {
        s?.content?.forEach(item => {
          if (item.targetId) {
            const el = document.getElementById(item.targetId);
            if (el) el.classList.remove('glyph-walkthrough-highlight');
          }
        });
      });
    };
  }, [currentStep, activeSection, isOpen, walkthroughMode, sections]);

  const handleNext = () => {
    const section = sections[activeSection];
    if (currentStep < section.content.length - 1) {
      setCurrentStep(currentStep + 1);
    } else if (activeSection < sections.length - 1) {
      setActiveSection(activeSection + 1);
      setCurrentStep(0);
    } else {
      setWalkthroughMode(false);
      setCurrentStep(0);
      setActiveSection(0);
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    } else if (activeSection > 0) {
      setActiveSection(activeSection - 1);
      setCurrentStep(sections[activeSection - 1].content.length - 1);
    }
  };

  const totalSteps = sections.reduce((sum, s) => sum + s.content.length, 0);
  const currentGlobalStep = sections.slice(0, activeSection).reduce((sum, s) => sum + s.content.length, 0) + currentStep + 1;

  if (!sections || sections.length === 0) return null;

  return (
    <>
      {/* Help Sidebar - Right Edge */}
      <div
        className="relative z-[9997] flex justify-end px-4 md:fixed md:right-0 md:bottom-52 md:px-0 group"
        style={{ 
          pointerEvents: 'auto',
          touchAction: 'manipulation',
          WebkitTapHighlightColor: 'transparent'
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Collapsed Sidebar Tab */}
        <button type="button" aria-label={'Open '+title} aria-expanded={isOpen}
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-sky-700 bg-slate-900 px-3 py-2 text-sm font-bold text-cyan-200 md:rounded-r-none md:px-2 md:py-3">
          <HelpCircle size={18}/><span className="md:hidden">Help</span>
        </button>

        {/* Hover Sidebar Preview */}
        <AnimatePresence>
          {isHovered && (
            <motion.div
              initial={{ x: 320, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 320, opacity: 0 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="hidden md:block absolute right-9 bottom-0 w-72 h-96 rounded-l-2xl bg-slate-900/98 backdrop-blur-2xl border-2 border-r-0 border-cyan-500/50 shadow-[0_0_60px_rgba(6,182,212,0.6)] overflow-hidden"
              onClick={() => setIsOpen(true)}
            >
              <div className="p-4 border-b border-cyan-500/30 bg-gradient-to-r from-cyan-600/20 to-blue-600/20">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/30 to-blue-600/30 border-2 border-cyan-400/60 items-center justify-center shadow-[0_0_20px_rgba(6,182,212,0.6)]">
                    <HelpCircle className="w-5 h-5 text-cyan-300" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">{title}</h3>
                    <p className="text-xs text-cyan-300">Quick Reference</p>
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Step-by-step guides, troubleshooting, and how-to tutorials.
                </p>
              </div>

              <div className="p-4 space-y-2 overflow-y-auto h-[calc(100%-140px)]">
                <div className="text-xs text-cyan-400 font-semibold mb-2">TOPICS</div>
                {sections.slice(0, 6).map((section, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    onClick={() => { setActiveSection(idx); setIsOpen(true); }}
                    className="p-3 rounded-lg bg-slate-800/50 border border-slate-700 hover:border-cyan-500/50 hover:bg-slate-800 transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.8)]" />
                      <span className="text-xs font-semibold text-white">{section.title}</span>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1 line-clamp-2">
                      {section.content[0]?.heading || 'Click to learn more'}
                    </p>
                  </motion.div>
                ))}
              </div>

              <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-slate-950 to-transparent">
                <div className="text-center text-xs text-cyan-400 font-semibold">
                  Click to open full guide →
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Help Panel Full-Page Overlay */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[99998] flex items-center justify-center p-4" onClick={() => setIsOpen(false)}>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/90 backdrop-blur-md"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="relative w-full max-w-7xl max-h-[92dvh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border-2 border-cyan-500/40 rounded-2xl overflow-hidden shadow-[0_0_80px_rgba(6,182,212,0.5),inset_0_0_60px_rgba(168,85,247,0.15)] h-full">
                
                {/* Header */}
                <div className="relative overflow-hidden border-b-2 border-cyan-500/30 bg-gradient-to-r from-cyan-500/10 via-purple-500/10 to-blue-500/10">
                  <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSA0MCAwIEwgMCAwIDAgNDAiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSg2LDE4MiwyMTIsMC4xKSIgc3Ryb2tlLXdpZHRoPSIxIi8+PC9wYXR0ZXJuPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSJ1cmwoI2dyaWQpIi8+PC9zdmc+')] opacity-30" />
                  
                  <div className="relative flex flex-wrap items-center justify-between p-3 md:p-6 gap-2">
                    <div className="flex items-center gap-4">
                      <motion.div 
                        animate={{ rotate: [0, 5, -5, 0] }}
                        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                        className="hidden md:flex w-14 h-14 rounded-xl bg-gradient-to-br from-cyan-500/30 to-purple-600/30 border-2 border-cyan-400/60 flex items-center justify-center shadow-[0_0_30px_rgba(6,182,212,0.6),inset_0_0_20px_rgba(168,85,247,0.3)]"
                      >
                        <HelpCircle className="w-7 h-7 text-cyan-300 drop-shadow-[0_0_10px_rgba(6,182,212,1)]" />
                      </motion.div>
                      <div>
                        <h2 className="text-lg md:text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-blue-300 to-purple-300">
                          {title}
                        </h2>
                        <p className="text-xs text-cyan-400/80 uppercase tracking-[0.3em] font-semibold">
                          {walkthroughMode ? 'Interactive Walkthrough' : 'Knowledge Base'}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-3">
                      {!walkthroughMode && (
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={(e) => { e.stopPropagation(); setWalkthroughMode(true); }}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600/80 to-blue-600/80 border border-purple-400/50 text-white text-sm font-bold shadow-[0_0_20px_rgba(168,85,247,0.5)] hover:shadow-[0_0_30px_rgba(168,85,247,0.8)] transition-all flex items-center gap-2"
                        >
                          <Target className="w-4 h-4" />
                          Start Tour
                        </motion.button>
                      )}
                      <button
                        aria-label="Close guide"
                        onClick={() => setIsOpen(false)}
                        className="p-3 rounded-xl hover:bg-white/10 transition-all border border-transparent hover:border-red-500/50"
                      >
                        <X className="w-5 h-5 text-slate-400 hover:text-red-400" />
                      </button>
                    </div>
                  </div>

                  {walkthroughMode && (
                    <div className="px-6 pb-4">
                      <div className="flex items-center gap-3 mb-2">
                        <span className="text-xs text-cyan-300 font-mono">
                          STEP {currentGlobalStep} / {totalSteps}
                        </span>
                        <div className="flex-1 h-1 bg-slate-800 rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${(currentGlobalStep / totalSteps) * 100}%` }}
                            className="h-full bg-gradient-to-r from-cyan-500 to-purple-500 shadow-[0_0_10px_rgba(6,182,212,0.8)]"
                          />
                        </div>
                        <span className="text-xs text-purple-300 font-mono">
                          {Math.round((currentGlobalStep / totalSteps) * 100)}%
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="relative">
                  {walkthroughMode ? (
                    <div className="p-8 min-h-[400px] flex flex-col">
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={`${activeSection}-${currentStep}`}
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -20 }}
                          transition={{ duration: 0.3 }}
                          className="flex-1"
                        >
                          <div className="flex items-center gap-3 mb-6">
                            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border-2 border-cyan-400/60 flex items-center justify-center shadow-[0_0_20px_rgba(6,182,212,0.4)]">
                              <span className="text-lg font-black text-cyan-300">
                                {currentGlobalStep}
                              </span>
                            </div>
                            <div>
                              <p className="text-xs text-purple-400 uppercase tracking-[0.2em] font-semibold">
                                {sections[activeSection].title}
                              </p>
                              <h3 className="text-xl font-black text-white">
                                {sections[activeSection].content[currentStep].heading}
                              </h3>
                            </div>
                          </div>

                          <div className="space-y-6">
                            <div className="p-6 rounded-xl bg-gradient-to-br from-slate-800/60 to-slate-900/60 border-2 border-cyan-500/30 shadow-[0_0_30px_rgba(6,182,212,0.2)]">
                              <p className="text-base text-slate-200 leading-relaxed">
                                {sections[activeSection].content[currentStep].text}
                              </p>
                            </div>

                            {sections[activeSection].content[currentStep].tip && (
                              <div className="flex items-start gap-3 p-4 rounded-xl bg-purple-500/10 border border-purple-400/30">
                                <Sparkles className="w-5 h-5 text-purple-400 flex-shrink-0 mt-0.5" />
                                <div>
                                  <p className="text-xs text-purple-400 font-bold uppercase tracking-wider mb-1">Pro Tip</p>
                                  <p className="text-sm text-purple-200">{sections[activeSection].content[currentStep].tip}</p>
                                </div>
                              </div>
                            )}

                            {sections[activeSection].content[currentStep].action && (
                              <div className="flex items-start gap-3 p-4 rounded-xl bg-cyan-500/10 border border-cyan-400/30">
                                <Target className="w-5 h-5 text-cyan-400 flex-shrink-0 mt-0.5" />
                                <div>
                                  <p className="text-xs text-cyan-400 font-bold uppercase tracking-wider mb-1">Action Required</p>
                                  <p className="text-sm text-cyan-200">{sections[activeSection].content[currentStep].action}</p>
                                </div>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      </AnimatePresence>

                      <div className="flex items-center justify-between pt-6 mt-6 border-t-2 border-slate-800/50">
                        <Button
                          onClick={handlePrev}
                          disabled={currentStep === 0 && activeSection === 0}
                          variant="outline"
                          className="border-slate-700 hover:border-cyan-500/50 hover:bg-cyan-500/10 disabled:opacity-30"
                        >
                          <ChevronLeft className="w-4 h-4 mr-1" />
                          Previous
                        </Button>

                        <div className="flex items-center gap-2">
                          {sections.map((_, sIdx) => (
                            <div key={sIdx} className="flex items-center gap-1">
                              {sections[sIdx].content.map((_, cIdx) => {
                                const isActive = sIdx === activeSection && cIdx === currentStep;
                                const isPast = sIdx < activeSection || (sIdx === activeSection && cIdx < currentStep);
                                return (
                                  <div
                                    key={cIdx}
                                    className={`w-2 h-2 rounded-full transition-all ${
                                      isActive 
                                        ? 'bg-cyan-400 w-8 shadow-[0_0_8px_rgba(6,182,212,1)]' 
                                        : isPast
                                          ? 'bg-purple-500/70'
                                          : 'bg-slate-700'
                                    }`}
                                  />
                                );
                              })}
                            </div>
                          ))}
                        </div>

                        <Button
                          onClick={handleNext}
                          className="bg-gradient-to-r from-cyan-600 to-purple-600 hover:from-cyan-500 hover:to-purple-500 shadow-[0_0_20px_rgba(6,182,212,0.4)]"
                        >
                          {currentGlobalStep === totalSteps ? 'Finish' : 'Next'}
                          <ChevronRight className="w-4 h-4 ml-1" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                  <div className="flex flex-col md:flex-row min-h-[500px] max-h-[70vh]">
                    <div className="w-full md:w-72 border-b md:border-b-0 md:border-r-2 border-slate-800/50 bg-slate-950/60 p-5 space-y-2 overflow-y-auto">
                        {sections.map((section, idx) => (
                          <button
                            key={idx}
                            onClick={() => setActiveSection(idx)}
                            className={`w-full text-left px-4 py-3 rounded-xl transition-all font-semibold text-sm ${
                              activeSection === idx
                                ? 'bg-gradient-to-r from-cyan-500/20 to-purple-500/20 border-2 border-cyan-400/60 text-cyan-300 shadow-[0_0_20px_rgba(6,182,212,0.3)]'
                                : 'text-slate-400 hover:text-white hover:bg-slate-800/50 border-2 border-transparent'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              {activeSection === idx ? (
                                <CheckCircle2 className="w-4 h-4 text-cyan-400" />
                              ) : (
                                <Circle className="w-4 h-4" />
                              )}
                              {section.title}
                            </div>
                          </button>
                        ))}
                      </div>

                      <div className="flex-1 p-8 overflow-y-auto overflow-x-hidden">
                        <AnimatePresence mode="wait">
                          <motion.div
                            key={activeSection}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="space-y-6 max-w-full"
                          >
                            {sections[activeSection]?.content?.map((item, idx) => (
                              <div key={idx} className="space-y-4">
                                <div className="p-6 rounded-xl bg-gradient-to-br from-slate-800/50 to-slate-900/50 border-2 border-purple-500/30 hover:border-cyan-400/50 transition-all shadow-[0_0_20px_rgba(168,85,247,0.15)] hover:shadow-[0_0_30px_rgba(6,182,212,0.25)]">
                                  <div className="flex items-start gap-4">
                                    <Zap className="w-6 h-6 text-cyan-400 flex-shrink-0 mt-1 drop-shadow-[0_0_10px_rgba(6,182,212,0.9)]" />
                                    <div className="flex-1 space-y-3 min-w-0">
                                      <h4 className="text-lg font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 to-purple-300 break-words">
                                        {item.heading}
                                      </h4>
                                      <p className="text-base text-slate-200 leading-relaxed break-words">
                                        {item.text}
                                      </p>
                                      {item.tip && (
                                        <div className="flex items-start gap-3 p-4 rounded-lg bg-purple-500/10 border border-purple-400/30 mt-3">
                                          <Sparkles className="w-5 h-5 text-purple-400 flex-shrink-0 mt-0.5" />
                                          <div>
                                            <p className="text-xs text-purple-400 font-bold uppercase tracking-wider mb-1">Pro Tip</p>
                                            <p className="text-sm text-purple-200 leading-relaxed">{item.tip}</p>
                                          </div>
                                        </div>
                                      )}
                                      {item.action && (
                                        <div className="flex items-start gap-3 p-4 rounded-lg bg-cyan-500/10 border border-cyan-400/30 mt-3">
                                          <Target className="w-5 h-5 text-cyan-400 flex-shrink-0 mt-0.5" />
                                          <div>
                                            <p className="text-xs text-cyan-400 font-bold uppercase tracking-wider mb-1">Action Required</p>
                                            <p className="text-sm text-cyan-200 leading-relaxed">{item.action}</p>
                                          </div>
                                        </div>
                                      )}
                                      {item.code && (
                                        <pre className="mt-4 p-4 rounded-lg bg-black/70 border border-cyan-500/40 overflow-x-auto max-w-full">
                                          <code className="text-sm font-mono text-green-400 leading-relaxed whitespace-pre-wrap break-all">
                                            {item.code}
                                          </code>
                                        </pre>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                {idx < sections[activeSection].content.length - 1 && (
                                  <div className="border-b border-slate-800/40 my-4" />
                                )}
                              </div>
                            ))}
                          </motion.div>
                        </AnimatePresence>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-5 border-t-2 border-cyan-500/20 bg-gradient-to-r from-slate-950/95 to-slate-900/95 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 text-xs font-bold uppercase tracking-wider shadow-[0_0_15px_rgba(6,182,212,0.3)]">
                      {walkthroughMode ? `${currentGlobalStep} of ${totalSteps}` : `${sections.length} Sections`}
                    </div>
                    {!walkthroughMode && (
                      <p className="text-xs text-slate-400">
                        Press <kbd className="px-2 py-1 rounded bg-slate-800 border border-slate-700 font-mono text-cyan-400">?</kbd> anytime for help
                      </p>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {walkthroughMode && (
                      <Button
                        onClick={() => setWalkthroughMode(false)}
                        variant="outline"
                        className="border-slate-700 hover:border-slate-600"
                      >
                        Exit Tour
                      </Button>
                    )}
                    <Button
                      onClick={() => setIsOpen(false)}
                      className="bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 shadow-[0_0_20px_rgba(6,182,212,0.4)] hover:shadow-[0_0_30px_rgba(6,182,212,0.6)] font-bold"
                    >
                      Got it
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <style>{`
        .glyph-walkthrough-highlight {
          position: relative;
          z-index: 9999 !important;
          box-shadow: 0 0 0 4px rgba(6, 182, 212, 0.6), 0 0 60px rgba(6, 182, 212, 0.8) !important;
          border-radius: 12px !important;
          animation: glyph-pulse 2s ease-in-out infinite !important;
        }

        @keyframes glyph-pulse {
          0%, 100% { box-shadow: 0 0 0 4px rgba(6, 182, 212, 0.6), 0 0 60px rgba(6, 182, 212, 0.8); }
          50% { box-shadow: 0 0 0 6px rgba(168, 85, 247, 0.7), 0 0 80px rgba(168, 85, 247, 0.9); }
        }
      `}</style>
    </>
  );
}
