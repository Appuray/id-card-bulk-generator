/// <reference types="react" />
'use client';

import React, { useState, useRef, useMemo } from 'react';
import Papa from 'papaparse';
import { CardTemplate, fuzzyMatchPhoto } from '../utils/canvasUtils';
import { 
  Upload, 
  FileText, 
  Image as ImageIcon, 
  Plus, 
  Trash2, 
  Download, 
  AlertCircle, 
  CheckCircle, 
  Link as LinkIcon, 
  ArrowRight, 
  ArrowLeft,
  Search,
  Database
} from 'lucide-react';

interface DataEntryProps {
  template: CardTemplate;
  rows: Record<string, string>[];
  setRows: React.Dispatch<React.SetStateAction<Record<string, string>[]>>;
  onNextStep: () => void;
  onPrevStep: () => void;
}

export default function DataEntry({ template, rows, setRows, onNextStep, onPrevStep }: DataEntryProps) {
  const [activeTab, setActiveTab] = useState<'csv' | 'manual'>('csv');
  const [page, setPage] = useState<number>(1);
  const ROWS_PER_PAGE = 20;

  const photoZone = template.zones.find(z => z.type === 'image');
  const photoZoneName = photoZone ? photoZone.name : 'Photo';

  const handleDownloadCSVTemplate = () => {
    const headers = template.zones.map(z => z.name);
    const csvContent = headers.join(',') + '\n';
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob as Blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ez_print_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCSVUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results: Papa.ParseResult<Record<string, string>>) => {
        const parsedRows = results.data;
        const newRows = parsedRows.map((r, i) => ({
          ...r,
          id: `row_${Date.now()}_${i}`,
          _selected: 'true'
        }));
        setRows((prev: Record<string, string>[]) => [...prev, ...newRows]);
      }
    });
    // Reset file input
    e.target.value = '';
  };

  const handlePhotoBatchUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    // We process these sequentially to prevent freezing
    const currentRows = [...rows];
    
    (Array.from(files) as File[]).forEach((file) => {
      // Fuzzy match by filename against Name column (or first text zone if Name doesn't exist)
      const nameZone = template.zones.find(z => z.name.toLowerCase().includes('name'))?.name 
                       || template.zones.find(z => z.type === 'text')?.name;
      
      if (!nameZone) return;

      const matchIndex = currentRows.findIndex(r => fuzzyMatchPhoto(file.name, r[nameZone]));
      
      if (matchIndex !== -1) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          setRows((latestRows: Record<string, string>[]) => {
            const updated = [...latestRows];
            const rowToUpdate = updated.findIndex(r => r.id === currentRows[matchIndex].id);
            if (rowToUpdate !== -1) {
               updated[rowToUpdate] = {
                 ...updated[rowToUpdate],
                 [photoZoneName]: ev.target?.result as string
               };
            }
            return updated;
          });
        };
        reader.readAsDataURL(file);
      }
    });
    
    // Reset file input
    e.target.value = '';
  };

  const handleManualPhotoUpload = (id: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setRows((prev: Record<string, string>[]) => prev.map((r: Record<string, string>) => r.id === id ? { ...r, [photoZoneName]: ev.target?.result as string } : r));
    };
    reader.readAsDataURL(file);
  };

  const handleAddManualRow = () => {
    setRows((prev: Record<string, string>[]) => [...prev, { id: `row_${Date.now()}`, _selected: 'true' } as Record<string, string>]);
  };

  const toggleRowSelection = (id: string) => {
    setRows((prev: Record<string, string>[]) => prev.map((r: Record<string, string>) => r.id === id ? { ...r, _selected: r._selected === 'true' ? 'false' : 'true' } : r));
  };

  const toggleAllSelection = () => {
    const allSelected = rows.every(r => r._selected === 'true');
    setRows((prev: Record<string, string>[]) => prev.map((r: Record<string, string>) => ({ ...r, _selected: allSelected ? 'false' : 'true' })));
  };

  const handleRowChange = (id: string, field: string, value: string) => {
    setRows((prev: Record<string, string>[]) => prev.map((r: Record<string, string>) => r.id === id ? { ...r, [field]: value } : r));
  };

  const deleteRow = (id: string) => {
    setRows((prev: Record<string, string>[]) => prev.filter((r: Record<string, string>) => r.id !== id));
  };

  const clearAllData = () => {
    if (confirm('Are you sure you want to clear all rows? This cannot be undone.')) {
      setRows([]);
    }
  };

  const paginatedRows = rows.slice((page - 1) * ROWS_PER_PAGE, page * ROWS_PER_PAGE);
  const totalPages = Math.max(1, Math.ceil(rows.length / ROWS_PER_PAGE));
  const selectedCount = rows.filter(r => r._selected === 'true').length;

  return (
    <div className="flex flex-col h-[75vh] min-h-[600px] border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">
      
      {/* HEADER & TABS */}
      <div className="border-b border-slate-200 bg-slate-50 p-4 flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex bg-slate-200/50 p-1 rounded-xl">
          <button 
            onClick={() => setActiveTab('csv')}
            className={`px-6 py-2 rounded-lg text-sm font-bold transition flex items-center gap-2 cursor-pointer ${activeTab === 'csv' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            <Database size={16} /> Bulk Dataset
          </button>
          <button 
            onClick={() => setActiveTab('manual')}
            className={`px-6 py-2 rounded-lg text-sm font-bold transition flex items-center gap-2 cursor-pointer ${activeTab === 'manual' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            <FileText size={16} /> Manual Entry
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button onClick={handleDownloadCSVTemplate} className="text-xs font-semibold text-slate-600 bg-white border border-slate-200 px-4 py-2 rounded-xl flex items-center gap-2 hover:bg-slate-50 transition cursor-pointer">
            <Download size={14} /> Blank CSV
          </button>
          <label className="text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 px-4 py-2 rounded-xl flex items-center gap-2 transition cursor-pointer shadow-sm">
            <Upload size={14} /> Import CSV
            <input type="file" accept=".csv" className="hidden" onChange={handleCSVUpload} />
          </label>
        </div>
      </div>

      {/* CONTENT AREA */}
      <div className="flex-1 overflow-auto bg-white relative">
        {rows.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 space-y-4 p-8 text-center">
             <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center border border-slate-100">
                <Database size={32} className="text-slate-300" />
             </div>
             <div>
                <h3 className="text-slate-700 font-bold mb-1">No data records found</h3>
                <p className="text-sm max-w-sm">Import a CSV file using the button above, or switch to Manual Entry to start typing records.</p>
             </div>
          </div>
        ) : (
          <div className="w-full">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10 text-xs text-slate-500 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="p-4 w-12 text-center">
                    <input type="checkbox" checked={rows.every(r => r._selected === 'true')} onChange={toggleAllSelection} className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600 cursor-pointer" />
                  </th>
                  <th className="p-4 w-16 text-center">#</th>
                  {template.zones.map(zone => (
                    <th key={zone.id} className="p-4">{zone.name} {zone.type === 'image' && ' (Photo)'}</th>
                  ))}
                  <th className="p-4 w-20 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {paginatedRows.map((row, index) => {
                  const globalIndex = (page - 1) * ROWS_PER_PAGE + index + 1;
                  return (
                    <tr key={row.id} className={`hover:bg-slate-50/50 transition ${row._selected === 'true' ? 'bg-white' : 'bg-slate-50/30 opacity-75'}`}>
                      <td className="p-4 text-center">
                        <input 
                          type="checkbox" 
                          checked={row._selected === 'true'} 
                          onChange={() => toggleRowSelection(row.id)} 
                          className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600 cursor-pointer" 
                        />
                      </td>
                      <td className="p-4 text-center text-slate-400 font-mono text-xs">{globalIndex}</td>
                      
                      {template.zones.map(zone => (
                        <td key={zone.id} className="p-4">
                          {zone.type === 'image' ? (
                             <div className="flex items-center gap-3">
                                {row[zone.name] ? (
                                   <div className="relative group">
                                     <img src={row[zone.name]} alt="Photo" className="w-10 h-10 rounded-lg object-cover border border-slate-200" />
                                     <div className="absolute -top-1 -right-1 bg-white rounded-full">
                                        <CheckCircle size={14} className="text-emerald-500" />
                                     </div>
                                   </div>
                                ) : (
                                   <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 border-dashed flex items-center justify-center text-slate-400">
                                      <ImageIcon size={16} />
                                   </div>
                                )}
                                {activeTab === 'manual' && (
                                   <label className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-600 px-2 py-1 rounded cursor-pointer transition">
                                     Upload
                                     <input type="file" accept="image/*" className="hidden" onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleManualPhotoUpload(row.id, e)} />
                                   </label>
                                )}
                             </div>
                          ) : (
                             <input 
                               type="text" 
                               value={row[zone.name] || ''} 
                               onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleRowChange(row.id, zone.name, e.target.value)}
                               className="w-full bg-transparent border-none p-1 focus:ring-2 focus:ring-indigo-500 rounded text-slate-700"
                               placeholder={`Enter ${zone.name}`}
                               disabled={activeTab === 'csv'}
                             />
                          )}
                        </td>
                      ))}
                      
                      <td className="p-4 text-right">
                        <button onClick={() => deleteRow(row.id)} className="text-red-400 hover:text-red-600 transition cursor-pointer p-1">
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            
            {activeTab === 'manual' && (
               <div className="p-4 border-t border-slate-100 bg-slate-50/50">
                  <button onClick={handleAddManualRow} className="flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-800 transition cursor-pointer px-2">
                    <Plus size={16} /> Add new row
                  </button>
               </div>
            )}
          </div>
        )}
      </div>

      {/* FOOTER ACTIONS & VALIDATION */}
      <div className="bg-slate-50 border-t border-slate-200 p-4">
         <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            
            {/* Pagination & Status */}
            <div className="flex items-center gap-4">
               {rows.length > 0 && (
                 <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-2 py-1">
                    <button 
                       disabled={page === 1} 
                       onClick={() => setPage((p: number) => p - 1)}
                       className="p-1 text-slate-500 hover:text-indigo-600 disabled:opacity-30 transition cursor-pointer"
                    ><ArrowLeft size={16} /></button>
                    <span className="text-xs font-semibold text-slate-600 px-2">Page {page} of {totalPages}</span>
                    <button 
                       disabled={page === totalPages} 
                       onClick={() => setPage((p: number) => p + 1)}
                       className="p-1 text-slate-500 hover:text-indigo-600 disabled:opacity-30 transition cursor-pointer"
                    ><ArrowRight size={16} /></button>
                 </div>
               )}
               
               <div className="text-xs font-semibold text-slate-500">
                  <span className="text-indigo-600 font-bold">{selectedCount}</span> / {rows.length} rows ready
               </div>
               
               {photoZone && rows.length > 0 && (
                  <label className="text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer">
                    <ImageIcon size={14} /> Auto-match Photos
                    <input type="file" multiple accept="image/*" className="hidden" onChange={handlePhotoBatchUpload} />
                  </label>
               )}
            </div>

            {/* Navigation */}
            <div className="flex items-center gap-2">
               {rows.length > 0 && (
                 <button onClick={clearAllData} className="text-xs font-semibold text-red-500 hover:text-red-700 px-4 py-2.5 rounded-xl transition cursor-pointer">
                   Clear All
                 </button>
               )}
               <button onClick={onPrevStep} className="py-2.5 px-5 text-sm font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition cursor-pointer">
                 Back
               </button>
               <button 
                 onClick={onNextStep} 
                 disabled={selectedCount === 0}
                 className="py-2.5 px-6 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition flex items-center gap-2 shadow-sm cursor-pointer"
               >
                 Review & Generate
               </button>
            </div>
         </div>
      </div>
    </div>
  );
}
