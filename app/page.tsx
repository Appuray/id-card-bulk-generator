'use client';

import React, { useState, useEffect } from 'react';
import TemplateEditor from '../components/TemplateEditor';
import DataEntry from '../components/DataEntry';
import BulkGenerator from '../components/BulkGenerator';
import { CardTemplate } from '../utils/canvasUtils';
import { 
  Check, 
  ClipboardList, 
  PenTool, 
  Printer, 
  Sparkles, 
  HelpCircle,
  AlertTriangle,
  Play,
  Layers,
  Users,
  ChevronRight,
  Sparkle
} from 'lucide-react';

const STEPS = [
  { id: 1, name: 'Template Setup', icon: PenTool, desc: 'Upload background & mark zones' },
  { id: 2, name: 'Data Entry', icon: ClipboardList, desc: 'Insert manual or CSV files' },
  { id: 3, name: 'Generate & Export', icon: Printer, desc: 'Interactive batch download' },
];

const SEED_TEMPLATE: CardTemplate = {
  frontImage: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="340" height="540" viewBox="0 0 340 540"><rect width="340" height="540" fill="%23ffffff"/><rect width="340" height="15" fill="%233b82f6"/><rect width="340" height="50" y="490" fill="%230f172a"/><circle cx="170" cy="190" r="60" fill="%23f8fafc" stroke="%23e2e8f0" stroke-width="2"/><text x="170" y="70" font-family="sans-serif" font-weight="bold" font-size="22" fill="%230f172a" text-anchor="middle">NEXUS ENTERPRISES</text><text x="170" y="94" font-family="sans-serif" font-size="11" fill="%232563eb" text-anchor="middle" letter-spacing="2">AUTOMATIC ACCESS CARD</text></svg>',
  backImage: null,
  widthMm: 54,
  heightMm: 86,
  zones: [
    { id: 'zone_photo', name: 'Profile Photo', type: 'image', x: 110, y: 130, width: 120, height: 120 },
    { id: 'zone_name', name: 'Name', type: 'text', x: 20, y: 280, width: 300, height: 40, fontSize: 18, fontWeight: 'bold', align: 'center', color: '#0f172a', fontFamily: 'Inter' },
    { id: 'zone_role', name: 'Designation', type: 'text', x: 20, y: 320, width: 300, height: 30, fontSize: 13, align: 'center', color: '#2563eb', fontFamily: 'Inter' },
    { id: 'zone_emp', name: 'Employee ID', type: 'text', x: 20, y: 380, width: 300, height: 25, fontSize: 12, align: 'center', color: '#64748b', fontFamily: 'Inter' },
    { id: 'zone_phone', name: 'Mobile', type: 'text', x: 20, y: 410, width: 300, height: 25, fontSize: 12, align: 'center', color: '#64748b', fontFamily: 'Inter' }
  ]
};

const SEED_ROWS = [
  {
    id: 'seed_1',
    _selected: 'true',
    'Profile Photo': 'https://picsum.photos/seed/alex/150/150',
    'Name': 'Alex Mercer',
    'Designation': 'SecOps Architect',
    'Employee ID': 'NEX-9010',
    'Mobile': '+1 (555) 120-4491'
  },
  {
    id: 'seed_2',
    _selected: 'true',
    'Profile Photo': 'https://picsum.photos/seed/sarah/150/150',
    'Name': 'Sarah Jenkins',
    'Designation': 'Lead UI Architect',
    'Employee ID': 'NEX-1052',
    'Mobile': '+1 (555) 890-3320'
  },
  {
    id: 'seed_3',
    _selected: 'true',
    'Profile Photo': 'https://picsum.photos/seed/marcus/150/150',
    'Name': 'Marcus Vance',
    'Designation': 'Director of Engineering',
    'Employee ID': 'NEX-4490',
    'Mobile': '+1 (555) 670-2210'
  }
];

export default function Home() {
  const [activeStep, setActiveStep] = useState<number>(1);
  const [template, setTemplate] = useState<CardTemplate>({
    frontImage: null,
    backImage: null,
    widthMm: 54,
    heightMm: 86,
    zones: [],
  });
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [showGuide, setShowGuide] = useState<boolean>(true);
  
  // Tasks onboarding States
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const onboarded = localStorage.getItem('ez_print_onboarded_v5');
      return !onboarded;
    }
    return false;
  });
  const [onboardingPage, setOnboardingPage] = useState<number>(1);

  const handleNextStep = () => {
    setActiveStep(prev => Math.min(3, prev + 1));
  };

  const handlePrevStep = () => {
    setActiveStep(prev => Math.max(1, prev - 1));
  };

  // ⚡ 1-Click interactive template + row seed loader as requested in TASK 6
  const handleLoadSampleDataset = () => {
    setTemplate(SEED_TEMPLATE);
    setRows(SEED_ROWS);
    localStorage.setItem('ez_print_onboarded_v5', 'true');
    setShowOnboarding(false);
    setActiveStep(2); // take them straight to Data Entry to see rows loaded!
  };

  const handleDismissOnboarding = () => {
    localStorage.setItem('ez_print_onboarded_v5', 'true');
    setShowOnboarding(false);
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between">
      
      {/* 5. RESPONSIVE WARNING AT VERY TOP FOR MOBILE USERS (TASK 5) */}
      <div className="xl:hidden bg-amber-50 border-b border-amber-250 text-amber-900 px-4 py-3 text-xs md:text-sm flex items-start gap-2.5 font-semibold justify-center">
        <AlertTriangle size={16} className="text-amber-500 shrink-0 mt-0.5" />
        <span>This designer suite works best on desktop browser platforms (minimum 1280px screen resolution recommended) for precise layer modifications.</span>
      </div>

      {/* 1. HEADER MODULE */}
      <header className="border-b border-slate-200 bg-white shadow-xs sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-650 bg-indigo-650 bg-indigo-600 rounded-xl p-2 text-white shadow-md shadow-indigo-100 flex items-center justify-center shrink-0">
              <Printer className="stroke-2" size={20} />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900 tracking-tight flex items-center gap-1.5 leading-none">
                EZ-Print ID Bulk Card Suite
              </h1>
              <p className="text-[11px] text-slate-500 font-medium tracking-wide mt-1 uppercase font-mono">
                Studio-grade automatic layout renderers
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setOnboardingPage(1);
                setShowOnboarding(true);
              }}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
            >
              <HelpCircle size={14} /> Quick Handbook
            </button>
            <div className="text-xs bg-slate-100 text-slate-600 px-3.5 py-1.5 rounded-lg font-semibold font-mono border border-slate-200">
              v1.2 (PRODUCTION STABLE)
            </div>
          </div>
        </div>
      </header>

      {/* 2. BODY CONTAINER */}
      <div className="max-w-7xl mx-auto w-full px-4 py-8 flex-grow space-y-8">
        
        {/* Handbook/Guide banner */}
        {showGuide && (
          <div className="relative overflow-hidden bg-indigo-950 text-white rounded-[24px] p-6 shadow-md border border-indigo-900 flex flex-col sm:flex-row items-add sm:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-2xl">
              <h4 className="font-bold text-xs text-indigo-300 uppercase tracking-widest flex items-center gap-1.5">
                <Sparkles size={14} className="text-amber-400 shrink-0" /> Enterprise Bulk ID Generator
              </h4>
              <p className="text-xs text-white/90 leading-relaxed font-sans">
                Ready to save hours of manual Illustrator formatting? Upload background mockups, mark custom drag-and-drop placeholder coordinates, import your CSV table of records, match profile directories instantly by name tokens, and export zip archives rendered at gorgeous 150/300/600 DPI quality.
              </p>
            </div>
            <button
              onClick={() => setShowGuide(false)}
              className="text-xs font-bold text-indigo-300 hover:text-white border border-indigo-800 hover:border-indigo-600 px-4 py-2 rounded-xl transition shrink-0 cursor-pointer"
            >
              Dismiss banner
            </button>
          </div>
        )}

        {/* 3. STEP INDICATOR WIDGET WITH DYNAMIC COMPLETION (TASK 1) */}
        <div className="bg-white border border-slate-200 rounded-[24px] p-4 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100">
            {STEPS.map((step) => {
              const StepIcon = step.icon;
              const isCompleted = activeStep > step.id;
              const isActive = activeStep === step.id;

              return (
                <div 
                  key={step.id} 
                  className={`flex items-center gap-4 p-4 transition-all duration-300 ${
                    isActive ? 'bg-indigo-50/50 shadow-inner rounded-xl md:bg-transparent md:shadow-none md:rounded-none' : ''
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-all ${
                    isCompleted 
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-600'
                      : isActive 
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-400'
                  }`}>
                    {isCompleted ? <Check size={18} className="stroke-2" /> : <StepIcon size={18} />}
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold text-indigo-600 font-mono">STEP {step.id}</span>
                      {isActive && <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-ping" />}
                      {isCompleted && (
                        <span className="text-[9px] bg-emerald-100 text-emerald-700 px-1.5 py-0.2 rounded font-semibold">
                          Completed
                        </span>
                      )}
                    </div>
                    <h3 className={`text-sm font-bold tracking-tight ${isActive ? 'text-slate-950 font-extrabold' : 'text-slate-700'}`}>
                      {step.name}
                    </h3>
                    <p className="text-[11px] text-slate-400">{step.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 4. ACTIVE STEP SCREEN INJECTOR */}
        <div className="relative min-h-[450px]">
          {activeStep === 1 && (
            <TemplateEditor
              template={template}
              setTemplate={setTemplate}
              onNextStep={handleNextStep}
            />
          )}

          {activeStep === 2 && (
            <DataEntry
              template={template}
              rows={rows}
              setRows={setRows}
              onNextStep={handleNextStep}
              onPrevStep={handlePrevStep}
            />
          )}

          {activeStep === 3 && (
            <BulkGenerator
              template={template}
              rows={rows}
              onPrevStep={handlePrevStep}
            />
          )}
        </div>

      </div>

      {/* 6. WELCOME SCREEN 3-STEP ONBOARDING OVERLAY MODAL (TASK 6) */}
      {showOnboarding && (
        <div className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[32px] max-w-xl w-full p-6 md:p-8 shadow-2xl relative flex flex-col space-y-6 animate-fadeIn">
            
            {/* Modal Header */}
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">
                <Sparkle size={13} className="text-indigo-600 animate-spin" />
                EZ-Print Suite Onboarding
              </div>
              <h2 className="text-xl md:text-2xl font-extrabold text-slate-950 tracking-tight">
                Studio ID Card Bulk Generator
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                Render thousands of custom, high-DPI cards directly from your browser layout rules.
              </p>
            </div>

            {/* Slider visual representation container */}
            <div className="border border-slate-100 bg-slate-50/50 rounded-2xl p-5 space-y-4">
              
              {onboardingPage === 1 && (
                <div className="space-y-3 text-center animate-fadeIn">
                  <div className="w-12 h-12 bg-indigo-100 rounded-2xl text-indigo-700 flex items-center justify-center mx-auto">
                    <Layers size={22} className="stroke-2 text-indigo-600" />
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm">Step 1: Overlay Mapping Studio</h4>
                  <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
                    Load your corporate card artwork background. Drag and scale dynamic bounding zones for employees name headers, phone keyfields, and photos placeholders.
                  </p>
                </div>
              )}

              {onboardingPage === 2 && (
                <div className="space-y-3 text-center animate-fadeIn">
                  <div className="w-12 h-12 bg-indigo-100 rounded-2xl text-indigo-700 flex items-center justify-center mx-auto">
                    <Users size={22} className="stroke-2 text-indigo-600" />
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm">Step 2: Excel CSV data ingestion</h4>
                  <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
                    Download custom CSV template models or import spreadsheets instantly. Select directory folder to fuzzy match faces with matching name tokens!
                  </p>
                </div>
              )}

              {onboardingPage === 3 && (
                <div className="space-y-3 text-center animate-fadeIn">
                  <div className="w-12 h-12 bg-indigo-100 rounded-2xl text-indigo-700 flex items-center justify-center mx-auto">
                    <Printer size={22} className="stroke-2 text-indigo-600" />
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm">Step 3: Crisp Render Exporter</h4>
                  <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
                    Toggle between 150, 300, or 600 DPI configurations. Export zip folder files dynamically conforming to custom naming patterns or print directly onto A4 paper sheets.
                  </p>
                </div>
              )}

              {/* Page dot switch flags */}
              <div className="flex justify-center gap-1.5 pt-1">
                {[1, 2, 3].map((p) => (
                  <button
                    key={p}
                    onClick={() => setOnboardingPage(p)}
                    className={`h-1.5 transition-all duration-300 rounded-full ${
                      onboardingPage === p ? 'w-5 bg-indigo-600' : 'w-1.5 bg-slate-205 bg-slate-300'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Actions CTA panel */}
            <div className="flex flex-col gap-2.5 pt-2">
              <button
                onClick={handleLoadSampleDataset}
                type="button"
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 px-6 rounded-2xl transition shadow-md hover:shadow-indigo-100 cursor-pointer text-xs md:text-sm"
              >
                ⚡ Auto-Load Sample Template & Mock Data
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (onboardingPage < 3) {
                      setOnboardingPage(p => p + 1);
                    } else {
                      handleDismissOnboarding();
                    }
                  }}
                  className="py-2.5 border border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-700 transition"
                >
                  {onboardingPage === 3 ? 'Close Guide' : 'Next Step'}
                </button>
                <button
                  type="button"
                  onClick={handleDismissOnboarding}
                  className="py-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-600 transition"
                >
                  Create from Scratch
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-200 py-6 mt-12 text-center text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="font-mono text-slate-400">
            Designed for professional high-DPI sheet & thermal ticket printers (CORS Compliant offsets)
          </p>
          <p className="font-semibold text-slate-500">
            © 2026 EZ-Print Suite • Run Offline Securely
          </p>
        </div>
      </footer>
    </main>
  );
}
