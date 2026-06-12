'use client';

import React, { useState, useEffect, useRef } from 'react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { CardTemplate, renderCardToDataURL, sanitizeFilename } from '../utils/canvasUtils';
import { 
  Settings, 
  Download, 
  Printer, 
  Play, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  CheckCircle, 
  Image as ImageIcon, 
  ZoomIn 
} from 'lucide-react';

interface BulkGeneratorProps {
  template: CardTemplate;
  rows: Record<string, string>[];
  onPrevStep: () => void;
}

interface GeneratedCard {
  id: string;
  name: string;
  mobile: string;
  dataUrl: string;
  filename: string;
}

export default function BulkGenerator({ template, rows, onPrevStep }: BulkGeneratorProps) {
  const validRows = rows.filter(r => r._selected === 'true');
  
  const [dpi, setDpi] = useState<150|300|600>(300);
  const [format, setFormat] = useState<'png'|'jpeg'>('png');
  const [quality, setQuality] = useState<number>(90);
  const [filenamePattern, setFilenamePattern] = useState<string>('{Name}_{Mobile}');
  
  const [previewIndex, setPreviewIndex] = useState<number>(0);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [progress, setProgress] = useState({ current: 0, total: validRows.length, name: '' });
  const [generatedCards, setGeneratedCards] = useState<GeneratedCard[]>([]);
  const [fullSizePreview, setFullSizePreview] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  // Update live preview when index or settings change
  useEffect(() => {
    if (validRows.length > 0 && !isGenerating && generatedCards.length === 0) {
      const generatePreview = async () => {
         const row = validRows[previewIndex] || validRows[0];
         const url = await renderCardToDataURL(template, row, dpi);
         setPreviewDataUrl(url);
      };
      generatePreview();
    }
  }, [previewIndex, template, validRows, dpi, isGenerating, generatedCards]);

  const handleGenerateAll = async () => {
     if (validRows.length === 0) return;
     
     setIsGenerating(true);
     setGeneratedCards([]);
     setProgress({ current: 0, total: validRows.length, name: '' });
     
     abortControllerRef.current = new AbortController();
     
     const cards: GeneratedCard[] = [];
     for (let i = 0; i < validRows.length; i++) {
        if (abortControllerRef.current.signal.aborted) {
           break;
        }
        
        const row = validRows[i];
        setProgress({ current: i + 1, total: validRows.length, name: row['Name'] || `Row ${i+1}` });
        
        // Render to Data URL via canvasUtils
        const dataUrl = await renderCardToDataURL(template, row, dpi);
        
        const filename = sanitizeFilename(filenamePattern, row) + (format === 'jpeg' ? '.jpg' : '.png');
        
        // Convert to JPEG if requested
        let finalDataUrl = dataUrl;
        if (format === 'jpeg') {
           const canvas = document.createElement('canvas');
           const img = new Image();
           await new Promise((res) => { img.onload = res; img.src = dataUrl; });
           canvas.width = img.width;
           canvas.height = img.height;
           const ctx = canvas.getContext('2d');
           if (ctx) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0);
              finalDataUrl = canvas.toDataURL('image/jpeg', quality / 100);
           }
        }

        cards.push({
           id: row.id,
           name: row['Name'] || 'Unknown',
           mobile: row['Mobile'] || '',
           dataUrl: finalDataUrl,
           filename
        });
        
        // Slight delay to allow the React UI to paint the progress bar
        await new Promise(r => setTimeout(r, 10));
     }
     
     if (!abortControllerRef.current.signal.aborted) {
       setGeneratedCards(cards);
     }
     setIsGenerating(false);
  };

  const handleCancel = () => {
     if (abortControllerRef.current) {
        abortControllerRef.current.abort();
     }
     setIsGenerating(false);
  };

  const handleDownloadZip = async () => {
     if (generatedCards.length === 0) return;
     const zip = new JSZip();
     
     generatedCards.forEach((card: GeneratedCard) => {
         const base64Data = card.dataUrl.split(',')[1];
         zip.file(card.filename, base64Data, { base64: true });
     });
     
     const content = await zip.generateAsync({ type: 'blob' });
     saveAs(content, `EZ_Print_Cards_${Date.now()}.zip`);
  };

  const handlePrintLayout = () => {
     if (generatedCards.length === 0) return;
     
     const printWindow = window.open('', '_blank');
     if (!printWindow) {
         alert('Please allow popups to print.');
         return;
     }
     
     const html = `
       <html>
         <head>
           <title>Print Layout</title>
           <style>
             body { margin: 0; padding: 0; background: #fff; font-family: sans-serif; }
             .page { 
                width: 210mm; 
                min-height: 297mm; 
                padding: 10mm; 
                margin: auto; 
                display: grid; 
                grid-template-columns: repeat(3, 54mm); 
                grid-auto-rows: 86mm;
                gap: 5mm; 
                align-content: start;
                justify-content: center;
             }
             @media print {
                @page { size: A4; margin: 0; }
                body { background: none; }
                .page { padding: 10mm; margin: 0; page-break-after: always; box-shadow: none; }
             }
             img { width: 54mm; height: 86mm; object-fit: contain; border: 1px dashed #ccc; }
           </style>
         </head>
         <body>
           <div class="page">
              ${generatedCards.map((c: GeneratedCard) => `<img src="${c.dataUrl}" alt="${c.name}" />`).join('')}
           </div>
           <script>
              window.onload = () => { setTimeout(() => window.print(), 500); };
           </script>
         </body>
       </html>
     `;
     printWindow.document.write(html);
     printWindow.document.close();
  };

  const availableTokens = template.zones.map(z => z.name);

  return (
    <div className="flex h-[75vh] min-h-[600px] border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">
       {/* Left Panel - Controls */}
       <div className="w-80 lg:w-96 flex-shrink-0 border-r border-slate-200 bg-white flex flex-col">
          <div className="p-5 border-b border-slate-100 flex-1 overflow-y-auto space-y-6">
             {/* Settings */}
             <div>
                <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-1.5"><Settings size={16}/> Render Settings</h3>
                
                <div className="space-y-4">
                   <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Output DPI (Resolution)</label>
                      <select value={dpi} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setDpi(Number(e.target.value) as 150|300|600)} className="w-full text-sm p-2 border border-slate-200 rounded-xl bg-white outline-none focus:border-indigo-500 cursor-pointer">
                         <option value={150}>150 DPI (Draft / Fast)</option>
                         <option value={300}>300 DPI (Standard Print)</option>
                         <option value={600}>600 DPI (High Quality)</option>
                      </select>
                   </div>
                   
                   <div className="grid grid-cols-2 gap-3">
                      <div>
                         <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Format</label>
                         <select value={format} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormat(e.target.value as 'png'|'jpeg')} className="w-full text-sm p-2 border border-slate-200 rounded-xl bg-white outline-none focus:border-indigo-500 cursor-pointer">
                            <option value="png">PNG</option>
                            <option value="jpeg">JPEG</option>
                         </select>
                      </div>
                      {format === 'jpeg' && (
                         <div>
                            <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Quality ({quality}%)</label>
                            <input type="range" min="60" max="100" value={quality} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuality(Number(e.target.value))} className="w-full mt-2 cursor-pointer" />
                         </div>
                      )}
                   </div>

                   <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1.5 block">File Naming Pattern</label>
                      <input 
                         type="text" 
                         value={filenamePattern} 
                         onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFilenamePattern(e.target.value)}
                         className="w-full text-sm p-2 border border-slate-200 rounded-xl bg-white outline-none focus:border-indigo-500 mb-2 font-mono"
                      />
                      <div className="flex flex-wrap gap-1.5">
                         {availableTokens.map(token => (
                            <button 
                               key={token}
                               onClick={() => setFilenamePattern((prev: string) => prev + `{${token}}`)}
                               className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-600 px-2 py-1 rounded-md font-mono transition cursor-pointer"
                            >
                               +{token}
                            </button>
                         ))}
                      </div>
                   </div>
                </div>
             </div>
             
             {/* Progress / Generate */}
             <div className="pt-4 border-t border-slate-100">
                {isGenerating ? (
                   <div className="space-y-3 bg-indigo-50 p-4 rounded-xl border border-indigo-100">
                      <div className="flex justify-between text-xs font-bold text-indigo-700">
                         <span>Generating Cards...</span>
                         <span>{Math.round((progress.current / progress.total) * 100)}%</span>
                      </div>
                      <div className="h-2 w-full bg-indigo-200 rounded-full overflow-hidden">
                         <div className="h-full bg-indigo-600 transition-all duration-200 ease-out" style={{ width: `${(progress.current / progress.total) * 100}%` }}></div>
                      </div>
                      <p className="text-[10px] text-indigo-600/70 truncate">Rendering: {progress.name}</p>
                      <button onClick={handleCancel} className="w-full mt-2 py-2 text-xs font-bold text-red-600 bg-red-100 hover:bg-red-200 rounded-lg transition cursor-pointer">Cancel Operation</button>
                   </div>
                ) : (
                   <button 
                      onClick={handleGenerateAll}
                      disabled={validRows.length === 0}
                      className="w-full py-4 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-md transition flex justify-center items-center gap-2 cursor-pointer"
                   >
                      <Play size={18} className="fill-current" />
                      Generate {validRows.length} Cards
                   </button>
                )}
             </div>
          </div>
          
          <div className="p-4 border-t border-slate-200 bg-slate-50 flex flex-col gap-2">
             <button onClick={onPrevStep} className="w-full py-2.5 text-xs font-bold text-slate-600 border border-slate-200 hover:bg-white rounded-xl transition cursor-pointer">← Back to Data Entry</button>
             {generatedCards.length > 0 && (
                <>
                   <button onClick={handleDownloadZip} className="w-full py-3 text-sm font-bold text-emerald-700 bg-emerald-100 border border-emerald-200 hover:bg-emerald-200 rounded-xl transition flex justify-center items-center gap-2 mt-2 cursor-pointer shadow-sm">
                      <Download size={16} /> Download All as ZIP
                   </button>
                   <button onClick={handlePrintLayout} className="w-full py-2.5 text-sm font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition flex justify-center items-center gap-2 cursor-pointer">
                      <Printer size={16} /> Print A4 Layout
                   </button>
                </>
             )}
          </div>
       </div>

       {/* Right Panel - Live Preview / Gallery */}
       <div className="flex-1 bg-slate-50/80 p-6 flex flex-col relative overflow-hidden">
          {generatedCards.length > 0 ? (
             <div className="flex-1 overflow-y-auto">
                <div className="flex items-center justify-between mb-4">
                   <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2"><CheckCircle className="text-emerald-500" /> Output Gallery</h3>
                   <span className="text-xs font-semibold text-slate-500 bg-white border border-slate-200 px-3 py-1 rounded-full">{generatedCards.length} Cards Ready</span>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pb-12">
                   {generatedCards.map((card: GeneratedCard) => (
                      <div key={card.id} className="bg-white border border-slate-200 p-2 rounded-xl shadow-sm group relative">
                         <div className="relative aspect-[54/86] bg-slate-100 rounded-lg overflow-hidden border border-slate-100 cursor-pointer" onClick={() => setFullSizePreview(card.dataUrl)}>
                            <img src={card.dataUrl} alt={card.name} className="w-full h-full object-contain" loading="lazy" />
                            <div className="absolute inset-0 bg-indigo-900/0 group-hover:bg-indigo-900/10 transition flex items-center justify-center opacity-0 group-hover:opacity-100">
                               <div className="bg-white text-indigo-700 p-2 rounded-full shadow-lg"><ZoomIn size={18} /></div>
                            </div>
                         </div>
                         <div className="mt-2 px-1">
                            <p className="text-xs font-bold text-slate-800 truncate">{card.name}</p>
                            <p className="text-[10px] text-slate-500 truncate">{card.mobile}</p>
                         </div>
                         <button 
                            onClick={() => saveAs(card.dataUrl, card.filename)}
                            className="absolute top-4 right-4 bg-white/90 hover:bg-white text-slate-700 p-1.5 rounded-lg shadow-sm border border-slate-200 opacity-0 group-hover:opacity-100 transition cursor-pointer"
                         >
                            <Download size={14} />
                         </button>
                      </div>
                   ))}
                </div>
             </div>
          ) : (
             <div className="flex-1 flex flex-col items-center justify-center">
                {validRows.length > 0 ? (
                   <>
                      <div className="bg-white p-4 rounded-3xl shadow-xl border border-slate-100 relative">
                         {previewDataUrl ? (
                            <img src={previewDataUrl} alt="Preview" className="h-[400px] w-auto rounded-xl object-contain border border-slate-100" />
                         ) : (
                            <div className="w-[250px] h-[400px] bg-slate-100 rounded-xl animate-pulse"></div>
                         )}
                         
                         {/* Navigation */}
                         <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-slate-900 text-white rounded-full px-4 py-2 shadow-xl">
                            <button 
                               onClick={() => setPreviewIndex((p: number) => Math.max(0, p - 1))}
                               disabled={previewIndex === 0}
                               className="p-1 hover:text-indigo-300 disabled:opacity-30 transition cursor-pointer"
                            ><ChevronLeft size={18}/></button>
                            <div className="text-xs font-bold font-mono px-2">
                               {previewIndex + 1} / {validRows.length}
                            </div>
                            <button 
                               onClick={() => setPreviewIndex((p: number) => Math.min(validRows.length - 1, p + 1))}
                               disabled={previewIndex === validRows.length - 1}
                               className="p-1 hover:text-indigo-300 disabled:opacity-30 transition cursor-pointer"
                            ><ChevronRight size={18}/></button>
                         </div>
                      </div>
                      <div className="mt-12 text-center max-w-sm">
                         <h4 className="font-bold text-slate-700 mb-1">Live Proofing Mode</h4>
                         <p className="text-xs text-slate-500">Review your generated layouts here before compiling the massive batch job.</p>
                      </div>
                   </>
                ) : (
                   <div className="text-center text-slate-400 space-y-4">
                      <ImageIcon size={48} className="mx-auto opacity-20" />
                      <p className="text-sm">No valid records selected to preview.</p>
                   </div>
                )}
             </div>
          )}
       </div>

       {/* Full Size Modal */}
       {fullSizePreview && (
          <div className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-4" onClick={() => setFullSizePreview(null)}>
             <div className="relative max-w-3xl max-h-[90vh] flex flex-col items-center">
                <button className="absolute -top-12 right-0 text-white hover:text-red-400 transition cursor-pointer" onClick={() => setFullSizePreview(null)}>
                   <X size={32} />
                </button>
                <img src={fullSizePreview} alt="Full Size" className="max-w-full max-h-[85vh] rounded-2xl shadow-2xl object-contain bg-white" onClick={(e: React.MouseEvent<HTMLImageElement>) => e.stopPropagation()} />
             </div>
          </div>
       )}
    </div>
  );
}
