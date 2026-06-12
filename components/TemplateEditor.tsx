/// <reference types="react" />
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CardTemplate, Zone, ZoneType } from '../utils/canvasUtils';
import { Upload, Plus, Trash2, Save, Download, ArrowRight, Image as ImageIcon, Type, Settings2, Bold, Italic, AlignLeft, AlignCenter, AlignRight } from 'lucide-react';

interface TemplateEditorProps {
  template: CardTemplate;
  setTemplate: React.Dispatch<React.SetStateAction<CardTemplate>>;
  onNextStep: () => void;
}

const CANVAS_NATIVE_WIDTH = 638;
const CANVAS_NATIVE_HEIGHT = 1016;

export default function TemplateEditor({ template, setTemplate, onNextStep }: TemplateEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [fabricCanvas, setFabricCanvas] = useState<any>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const isSyncing = useRef(false);

  // Initialize Canvas
  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;
    
    let canvasObj: any = null;
    
    const init = async () => {
      const fabric = await import('fabric');
      canvasObj = new fabric.Canvas(canvasRef.current!, {
        preserveObjectStacking: true,
        selection: false,
      });

      const resize = () => {
         if (containerRef.current && canvasObj) {
            const containerW = containerRef.current.clientWidth;
            const containerH = containerRef.current.clientHeight;
            
            const scaleW = (containerW - 64) / CANVAS_NATIVE_WIDTH;
            const scaleH = (containerH - 64) / CANVAS_NATIVE_HEIGHT;
            const scale = Math.min(scaleW, scaleH);

            const finalW = CANVAS_NATIVE_WIDTH * scale;
            const finalH = CANVAS_NATIVE_HEIGHT * scale;

            canvasObj.setDimensions({ width: finalW, height: finalH });
            canvasObj.setZoom(scale);
         }
      };
      window.addEventListener('resize', resize);
      resize();

      canvasObj.on('object:modified', (e: any) => {
         if (isSyncing.current) return;
         const target = e.target;
         if (!target || !target.id) return;
         
         setTemplate((prev: CardTemplate) => {
            const zones = prev.zones.map((z: Zone) => {
               if (z.id === target.id) {
                  const newWidth = target.width * target.scaleX;
                  const newHeight = target.height * target.scaleY;
                  
                  // Reset scale to 1 to prevent text distortion
                  target.set({ scaleX: 1, scaleY: 1, width: newWidth, height: newHeight });
                  const rect = target._objects[0];
                  if (rect) {
                     rect.set({ width: newWidth, height: newHeight });
                  }
                  target.addWithUpdate();
                  canvasObj.requestRenderAll();

                  return {
                     ...z,
                     x: Math.round(target.left),
                     y: Math.round(target.top),
                     width: Math.round(newWidth),
                     height: Math.round(newHeight),
                  };
               }
               return z;
            });
            return { ...prev, zones };
         });
      });

      canvasObj.on('selection:created', (e: any) => {
         if (e.selected && e.selected.length > 0) {
            setSelectedZoneId(e.selected[0].id);
         }
      });
      canvasObj.on('selection:updated', (e: any) => {
         if (e.selected && e.selected.length > 0) {
            setSelectedZoneId(e.selected[0].id);
         }
      });
      canvasObj.on('selection:cleared', () => {
         setSelectedZoneId(null);
      });

      setFabricCanvas(canvasObj);
    };
    init();

    return () => {
      if (canvasObj) {
        canvasObj.dispose();
      }
    };
  }, [setTemplate]);

  // Update Background Image
  useEffect(() => {
    if (!fabricCanvas) return;
    const updateBg = async () => {
      if (template.frontImage) {
        const fabric = await import('fabric');
        const img = new Image();
        img.src = template.frontImage;
        img.onload = () => {
          const fImg = new fabric.FabricImage(img);
          fImg.scaleToWidth(CANVAS_NATIVE_WIDTH);
          fabricCanvas.backgroundImage = fImg;
          fabricCanvas.requestRenderAll();
        };
      } else {
        fabricCanvas.backgroundImage = null;
        fabricCanvas.backgroundColor = '#ffffff';
        fabricCanvas.requestRenderAll();
      }
    };
    updateBg();
  }, [template.frontImage, fabricCanvas]);

  // Sync Objects
  useEffect(() => {
    if (!fabricCanvas) return;

    const syncObjects = async () => {
      isSyncing.current = true;
      const fabric = await import('fabric');
      const existingObjects = fabricCanvas.getObjects();
      
      existingObjects.forEach((obj: any) => {
        if (!template.zones.find(z => z.id === obj.id)) {
          fabricCanvas.remove(obj);
        }
      });

      template.zones.forEach(zone => {
        const existing = existingObjects.find((o: any) => o.id === zone.id);
        if (existing) {
           const textObj = existing._objects[1];
           if (textObj && textObj.text !== zone.name) {
              textObj.set({ text: zone.name });
              existing.addWithUpdate();
              fabricCanvas.requestRenderAll();
           }
        } else {
           const rect = new fabric.Rect({
             width: zone.width,
             height: zone.height,
             fill: zone.type === 'text' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(34, 197, 94, 0.2)',
             stroke: zone.type === 'text' ? '#3b82f6' : '#22c55e',
             strokeWidth: 2,
             originX: 'center',
             originY: 'center',
           });
           
           const text = new fabric.Text(zone.name, {
             fontSize: 24,
             fill: '#0f172a',
             originX: 'center',
             originY: 'center',
             fontFamily: 'sans-serif',
             fontWeight: 'bold',
           });

           const group = new fabric.Group([rect, text], {
             left: zone.x,
             top: zone.y,
             width: zone.width,
             height: zone.height,
             id: zone.id,
             transparentCorners: false,
             cornerColor: '#3b82f6',
             cornerSize: 12,
             originX: 'left',
             originY: 'top',
           } as any);

           fabricCanvas.add(group);
           fabricCanvas.setActiveObject(group);
           fabricCanvas.requestRenderAll();
        }
      });
      isSyncing.current = false;
    };

    syncObjects();
  }, [template.zones, fabricCanvas]);

  const handleBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        setTemplate((prev: CardTemplate) => ({ ...prev, frontImage: ev.target?.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAddZone = (type: ZoneType, defaultName: string) => {
    let finalName = defaultName;
    if (defaultName === 'Custom') {
      const name = prompt('Enter custom field name:');
      if (!name) return;
      finalName = name;
    }

    const newZone: Zone = {
      id: `zone_${Date.now()}`,
      name: finalName,
      type,
      x: CANVAS_NATIVE_WIDTH / 2 - 100,
      y: CANVAS_NATIVE_HEIGHT / 2 - 25,
      width: 200,
      height: 50,
      fontSize: 16,
      fontFamily: 'Inter',
      fontWeight: 'normal',
      align: 'left',
      color: '#000000',
      italic: false,
    };
    setTemplate((prev: CardTemplate) => ({ ...prev, zones: [...prev.zones, newZone] }));
  };

  const handleRemoveZone = (id: string) => {
    setTemplate((prev: CardTemplate) => ({ ...prev, zones: prev.zones.filter((z: Zone) => z.id !== id) }));
    if (selectedZoneId === id) setSelectedZoneId(null);
  };

  const handleUpdateZone = (id: string, updates: Partial<Zone>) => {
    setTemplate((prev: CardTemplate) => ({
      ...prev,
      zones: prev.zones.map((z: Zone) => z.id === id ? { ...z, ...updates } : z)
    }));
  };

  const handleSaveTemplate = () => {
    localStorage.setItem('ez_print_template', JSON.stringify(template));
    alert('Template saved successfully!');
  };

  const handleLoadTemplate = () => {
    const saved = localStorage.getItem('ez_print_template');
    if (saved) {
      setTemplate(JSON.parse(saved));
    }
  };

  const selectedZone = template.zones.find(z => z.id === selectedZoneId);

  return (
    <div className="flex h-[75vh] min-h-[600px] border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">
      {/* SIDEBAR */}
      <div className="w-80 flex-shrink-0 border-r border-slate-200 bg-white flex flex-col">
        <div className="p-4 border-b border-slate-100 space-y-4">
           <h3 className="text-sm font-bold text-slate-900">Background Image</h3>
           <label className="flex items-center justify-center gap-2 w-full bg-slate-50 border-2 border-dashed border-slate-300 hover:border-indigo-400 text-slate-600 hover:text-indigo-600 rounded-xl py-4 transition cursor-pointer">
             <Upload size={18} />
             <span className="text-sm font-semibold">Upload PNG/JPG</span>
             <input type="file" className="hidden" accept="image/png, image/jpeg" onChange={handleBgUpload} />
           </label>
        </div>
        
        <div className="p-4 border-b border-slate-100">
           <h3 className="text-sm font-bold text-slate-900 mb-3">Add Data Zones</h3>
           <div className="grid grid-cols-2 gap-2">
              <button onClick={() => handleAddZone('text', 'Name')} className="flex items-center gap-1.5 px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-lg transition cursor-pointer"><Type size={14}/> Name</button>
              <button onClick={() => handleAddZone('text', 'Mobile')} className="flex items-center gap-1.5 px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-lg transition cursor-pointer"><Type size={14}/> Mobile</button>
              <button onClick={() => handleAddZone('image', 'Photo')} className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-lg transition cursor-pointer"><ImageIcon size={14}/> Photo</button>
              <button onClick={() => handleAddZone('text', 'Custom')} className="flex items-center gap-1.5 px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg transition cursor-pointer"><Plus size={14}/> Custom</button>
           </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 bg-slate-50/50">
           {selectedZone ? (
             <div className="space-y-4">
                <div className="flex items-center justify-between">
                   <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider flex items-center gap-1.5"><Settings2 size={14} /> Zone Settings</h4>
                   <button onClick={() => handleRemoveZone(selectedZone.id)} className="text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 p-1.5 rounded-md transition cursor-pointer"><Trash2 size={14}/></button>
                </div>
                
                <div className="space-y-3">
                   <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Label / Field Name</label>
                      <input type="text" value={selectedZone.name} onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleUpdateZone(selectedZone.id, { name: e.target.value })} className="w-full text-sm p-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                   </div>
                   
                   {selectedZone.type === 'text' && (
                      <>
                         <div className="grid grid-cols-2 gap-3">
                            <div>
                               <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Font Family</label>
                               <select value={selectedZone.fontFamily} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => handleUpdateZone(selectedZone.id, { fontFamily: e.target.value })} className="w-full text-sm p-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer">
                                  <option>Inter</option>
                                  <option>Arial</option>
                                  <option>Roboto</option>
                                  <option>Montserrat</option>
                                  <option>Georgia</option>
                               </select>
                            </div>
                            <div>
                               <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Font Size ({selectedZone.fontSize}px)</label>
                               <input type="range" min="8" max="72" value={selectedZone.fontSize} onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleUpdateZone(selectedZone.id, { fontSize: parseInt(e.target.value) })} className="w-full mt-2 cursor-pointer" />
                            </div>
                         </div>
                         
                         <div className="grid grid-cols-2 gap-3">
                            <div>
                               <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Color</label>
                               <div className="flex items-center gap-2">
                                 <input type="color" value={selectedZone.color} onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleUpdateZone(selectedZone.id, { color: e.target.value })} className="w-8 h-8 rounded border border-slate-200 cursor-pointer" />
                                 <span className="text-xs text-slate-500 font-mono">{selectedZone.color?.toUpperCase()}</span>
                               </div>
                            </div>
                            <div>
                               <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Style</label>
                               <div className="flex gap-1">
                                  <button onClick={() => handleUpdateZone(selectedZone.id, { fontWeight: selectedZone.fontWeight === 'bold' ? 'normal' : 'bold' })} className={`flex-1 flex justify-center p-1.5 rounded-md border transition cursor-pointer ${selectedZone.fontWeight === 'bold' ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'bg-white border-slate-200 text-slate-600'}`}><Bold size={14}/></button>
                                  <button onClick={() => handleUpdateZone(selectedZone.id, { italic: !selectedZone.italic })} className={`flex-1 flex justify-center p-1.5 rounded-md border transition cursor-pointer ${selectedZone.italic ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'bg-white border-slate-200 text-slate-600'}`}><Italic size={14}/></button>
                               </div>
                            </div>
                         </div>
                         
                         <div>
                            <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Alignment</label>
                            <div className="flex gap-1">
                               <button onClick={() => handleUpdateZone(selectedZone.id, { align: 'left' })} className={`flex-1 flex justify-center p-1.5 rounded-md border transition cursor-pointer ${selectedZone.align === 'left' ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'bg-white border-slate-200 text-slate-600'}`}><AlignLeft size={14}/></button>
                               <button onClick={() => handleUpdateZone(selectedZone.id, { align: 'center' })} className={`flex-1 flex justify-center p-1.5 rounded-md border transition cursor-pointer ${selectedZone.align === 'center' ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'bg-white border-slate-200 text-slate-600'}`}><AlignCenter size={14}/></button>
                               <button onClick={() => handleUpdateZone(selectedZone.id, { align: 'right' })} className={`flex-1 flex justify-center p-1.5 rounded-md border transition cursor-pointer ${selectedZone.align === 'right' ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'bg-white border-slate-200 text-slate-600'}`}><AlignRight size={14}/></button>
                            </div>
                         </div>
                      </>
                   )}
                   {selectedZone.type === 'image' && (
                      <div className="bg-emerald-50 text-emerald-700 p-3 rounded-xl border border-emerald-200 text-xs">
                         <ImageIcon className="mb-2 text-emerald-600" size={20}/>
                         <strong>Photo Zone.</strong> This area will be used to automatically crop and place employee photos during generation.
                      </div>
                   )}
                </div>
             </div>
          ) : (
             <div className="text-center text-slate-400 mt-8 space-y-3">
                <Settings2 size={32} className="mx-auto opacity-20" />
                <p className="text-sm">Select a zone on the canvas to edit its properties.</p>
             </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 bg-white grid grid-cols-2 gap-2">
           <button onClick={handleSaveTemplate} className="py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"><Save size={14}/> Save</button>
           <button onClick={handleLoadTemplate} className="py-2.5 text-xs font-bold text-slate-600 border border-slate-200 hover:bg-slate-50 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"><Download size={14}/> Load</button>
           <button onClick={onNextStep} className="col-span-2 py-3 mt-2 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition flex items-center justify-center gap-2 shadow-sm cursor-pointer">Next Step <ArrowRight size={16}/></button>
        </div>
      </div>

      {/* CANVAS AREA */}
      <div className="flex-1 bg-slate-100/80 flex flex-col relative" ref={containerRef}>
         <div className="absolute inset-0 p-8 flex items-center justify-center">
            <div className="bg-white shadow-xl relative ring-1 ring-slate-900/5">
              <canvas ref={canvasRef} />
            </div>
         </div>
      </div>
    </div>
  );
}
