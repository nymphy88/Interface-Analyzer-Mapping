
import React, { useState, useCallback, useRef, useMemo, useEffect, memo } from 'react';
import { AppState, UIElement, UIGroup, AnalysisResult } from './types';
import { analyzeUI, autoGroupElements } from './services/geminiService';
import { OverlayManager } from './components/OverlayManager';
import { SAMPLE_IMAGE_BASE64, SAMPLE_RESULT } from './services/mockData';

// Memoized Card component to prevent expensive sidebar re-renders during drags
const ElementCard = memo(({ 
  el, 
  isSelected, 
  isDragged, 
  isDropTarget, 
  activeMenuId, 
  onSelect, 
  onDragStart, 
  onDragOver, 
  onDrop, 
  onMouseEnter, 
  onMouseLeave, 
  onToggleLock, 
  onDelete, 
  onGenerateSnippet,
  onUpdateElement,
  onAssignToGroup,
  onCommitResult,
  onToggleMenu,
  elementRef
}: any) => {
  return (
    <div 
      ref={elementRef}
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={onSelect}
      className={`p-2 rounded-md border transition-all cursor-grab active:cursor-grabbing mb-1 relative group
        ${isSelected 
          ? 'border-cyan-500 bg-cyan-500/15 ring-1 ring-cyan-500 shadow-lg z-10' 
          : 'border-white/5 bg-white/5 hover:border-white/20 hover:bg-white/[0.08]'}
        ${isDragged ? 'opacity-20 scale-95' : 'opacity-100 scale-100'}
        ${isDropTarget ? 'border-cyan-400 border-dashed bg-cyan-400/5 translate-y-1' : ''}`}
    >
      <div className="flex items-center gap-2 mb-1 pointer-events-none">
        <span className={`text-[8px] font-black px-1 py-0.5 rounded uppercase tracking-tighter shrink-0
          ${el.type === 'Input_Field' ? 'bg-blue-500/20 text-blue-400' : 
            el.type === 'Action_Button' ? 'bg-green-500/20 text-green-400' :
            el.type === 'Data_Display' ? 'bg-purple-500/20 text-purple-400' :
            el.type === 'Navigation_Element' ? 'bg-orange-500/20 text-orange-400' :
            'bg-red-500/20 text-red-400'}`}
        >
          {el.type.split('_')[0][0]}
        </span>
        <h3 className="font-bold text-[11px] text-white/90 truncate flex-1 pointer-events-none">{el.id}</h3>
        <div className="flex items-center gap-1 shrink-0">
          {el.isLocked && <i className="fas fa-lock text-[8px] text-white/40"></i>}
          <button 
            onClick={(e) => { e.stopPropagation(); onToggleMenu(); }}
            className={`p-1 rounded hover:bg-white/10 transition-colors pointer-events-auto ${activeMenuId === el.id ? 'text-cyan-400 bg-white/10' : 'text-white/20'}`}
          >
            <i className="fas fa-ellipsis-v text-[9px]"></i>
          </button>
        </div>
      </div>
      
      {activeMenuId === el.id && (
        <div className="absolute right-2 top-8 w-36 bg-[#16161e] border border-white/10 rounded-lg shadow-2xl z-[60] overflow-hidden" onClick={(e) => e.stopPropagation()}>
          <button onClick={() => { onToggleLock(); onToggleMenu(); }} className="w-full text-left px-3 py-1.5 text-[10px] hover:bg-white/5 flex items-center gap-2 border-b border-white/5">
            <i className={`fas ${el.isLocked ? 'fa-unlock' : 'fa-lock'} w-3`}></i>
            {el.isLocked ? 'Unlock' : 'Lock'}
          </button>
          <button onClick={() => onDelete()} disabled={el.isLocked} className={`w-full text-left px-3 py-1.5 text-[10px] flex items-center gap-2 border-b border-white/5 ${el.isLocked ? 'text-white/20' : 'hover:bg-red-500/20 text-red-400'}`}>
            <i className="fas fa-trash-alt w-3"></i> Delete
          </button>
          <button onClick={() => { onSelect(); onToggleMenu(); }} className="w-full text-left px-3 py-1.5 text-[10px] hover:bg-white/5 flex items-center gap-2">
            <i className="fas fa-expand w-3"></i> Details
          </button>
        </div>
      )}

      {isSelected ? (
        <div className="mt-2 space-y-2 border-t border-white/10 pt-2" onClick={(e) => e.stopPropagation()}>
          <div>
            <textarea
              className="w-full bg-black/40 border border-white/10 rounded p-1.5 text-[10px] text-white/80 focus:border-cyan-500/50 outline-none resize-none h-12 custom-scrollbar disabled:opacity-50"
              value={el.purpose}
              disabled={el.isLocked}
              onChange={(e) => onUpdateElement({ purpose: e.target.value })}
              onBlur={onCommitResult}
              placeholder="Purpose..."
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Group..."
              disabled={el.isLocked}
              className="flex-1 bg-black/40 border border-white/10 rounded px-1.5 py-1 text-[10px] text-white/90 focus:border-cyan-500/50 outline-none disabled:opacity-50"
              defaultValue={el.groupName || ''}
              onKeyDown={(e) => { if (e.key === 'Enter') onAssignToGroup((e.target as HTMLInputElement).value); }}
              onBlur={(e) => onAssignToGroup(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-4 gap-1">
            {el.box_2d.map((val: number, idx: number) => (
              <input
                key={idx}
                type="number"
                disabled={el.isLocked}
                className="bg-black/40 border border-white/10 rounded p-1 text-[9px] text-cyan-400 text-center focus:border-cyan-500/50 outline-none"
                value={val}
                onChange={(e) => {
                  const newBox = [...el.box_2d];
                  newBox[idx] = parseInt(e.target.value) || 0;
                  onUpdateElement({ box_2d: newBox });
                }}
                onBlur={onCommitResult}
              />
            ))}
          </div>
          <button onClick={onGenerateSnippet} className="w-full bg-cyan-500 hover:bg-cyan-400 text-white text-[9px] font-black py-1 rounded transition-colors uppercase tracking-widest">
            React Snippet
          </button>
        </div>
      ) : (
        <p className="text-[9px] text-white/30 truncate pointer-events-none italic">{el.purpose}</p>
      )}
    </div>
  );
});

const App: React.FC = () => {
  const [state, setState] = useState<AppState>({
    image: null,
    isAnalyzing: false,
    result: null,
    error: null,
    history: { past: [], future: [] }
  });
  const [isGrouping, setIsGrouping] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredGroupId, setHoveredGroupId] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [isSnapEnabled, setIsSnapEnabled] = useState(true);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const elementRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const commitResult = useCallback((newResult: AnalysisResult) => {
    setState(prev => ({
      ...prev,
      result: newResult,
      history: {
        past: prev.result ? [...prev.history.past, JSON.parse(JSON.stringify(prev.result))] : prev.history.past,
        future: [],
      }
    }));
  }, []);

  const undo = useCallback(() => {
    setState(prev => {
      if (prev.history.past.length === 0 || !prev.result) return prev;
      const previous = prev.history.past[prev.history.past.length - 1];
      return {
        ...prev,
        result: previous,
        history: { past: prev.history.past.slice(0, -1), future: [JSON.parse(JSON.stringify(prev.result)), ...prev.history.future] }
      };
    });
  }, []);

  const redo = useCallback(() => {
    setState(prev => {
      if (prev.history.future.length === 0 || !prev.result) return prev;
      const next = prev.history.future[0];
      return {
        ...prev,
        result: next,
        history: { past: [...prev.history.past, JSON.parse(JSON.stringify(prev.result))], future: prev.history.future.slice(1) }
      };
    });
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'z') { if (e.shiftKey) redo(); else undo(); }
      else if ((e.metaKey || e.ctrlKey) && e.key === 'y') redo();
      else if (e.key === 's') setIsSnapEnabled(prev => !prev);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo]);

  useEffect(() => {
    if (selectedId && state.result) {
      const element = state.result.elements.find(el => el.id === selectedId);
      if (element?.groupId) setCollapsedGroups(prev => { if (prev.has(element.groupId!)) { const n = new Set(prev); n.delete(element.groupId!); return n; } return prev; });
      setTimeout(() => elementRefs.current[selectedId]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 100);
    }
  }, [selectedId, state.result]);

  // Combined update and commit to prevent jumps
  const handleFinalResize = useCallback((id: string, newBox: [number, number, number, number]) => {
    setState(prev => {
      if (!prev.result) return prev;
      const newElements = prev.result.elements.map(el => el.id === id ? { ...el, box_2d: newBox } : el);
      const newResult = { ...prev.result, elements: newElements };
      return {
        ...prev,
        result: newResult,
        history: { past: [...prev.history.past, JSON.parse(JSON.stringify(prev.result))], future: [] }
      };
    });
  }, []);

  const updateElement = useCallback((id: string, updates: Partial<UIElement>) => {
    setState(prev => {
      if (!prev.result) return prev;
      const newElements = prev.result.elements.map(el => el.id === id ? { ...el, ...updates } : el);
      return { ...prev, result: { ...prev.result, elements: newElements } };
    });
  }, []);

  const handleToggleLock = useCallback((id: string) => {
    setState(prev => {
      if (!prev.result) return prev;
      const newElements = prev.result.elements.map(e => e.id === id ? { ...e, isLocked: !e.isLocked } : e);
      return {
        ...prev,
        result: { ...prev.result, elements: newElements },
        history: { past: [...prev.history.past, JSON.parse(JSON.stringify(prev.result))], future: [] }
      };
    });
  }, []);

  const loadSampleData = () => {
    setState({ image: SAMPLE_IMAGE_BASE64, isAnalyzing: false, result: JSON.parse(JSON.stringify(SAMPLE_RESULT)), error: null, history: { past: [], future: [] } });
    setSelectedId(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => setState({ image: event.target?.result as string, isAnalyzing: false, result: null, error: null, history: { past: [], future: [] } });
      reader.readAsDataURL(file);
    }
  };

  const runAnalysis = async () => {
    if (!state.image) return;
    setState(prev => ({ ...prev, isAnalyzing: true, error: null }));
    try {
      const result = await analyzeUI(state.image);
      setState(prev => ({ ...prev, isAnalyzing: false, result, error: null, history: { past: [], future: [] } }));
    } catch (err: any) { setState(prev => ({ ...prev, isAnalyzing: false, error: err.message })); }
  };

  const handleAutoGroup = async () => {
    if (!state.image || !state.result) return;
    setIsGrouping(true);
    try {
      const res = await autoGroupElements(state.image, state.result.elements);
      commitResult({ ...state.result, elements: res.elements, groups: res.groups });
    } catch (err: any) { alert(`Grouping failed: ${err.message}`); }
    finally { setIsGrouping(false); }
  };

  const handleRenameGroup = (oldId: string, newName: string) => {
    if (!newName.trim() || !state.result) { setEditingGroupId(null); return; }
    const newId = newName.trim().toLowerCase().replace(/\s+/g, '-');
    const groups = (state.result.groups || []).map(g => g.id === oldId ? { ...g, id: newId, name: newName.trim() } : g);
    const elements = state.result.elements.map(el => el.groupId === oldId ? { ...el, groupId: newId } : el);
    commitResult({ ...state.result, groups, elements });
    setEditingGroupId(null);
  };

  const deleteElement = useCallback((id: string) => {
    setState(prev => {
      if (!prev.result) return prev;
      const element = prev.result.elements.find(e => e.id === id);
      if (element?.isLocked) return prev;
      
      const newElements = prev.result.elements.filter(el => el.id !== id);
      const newResult = { ...prev.result, elements: newElements };
      
      return {
        ...prev,
        result: newResult,
        history: { past: [...prev.history.past, JSON.parse(JSON.stringify(prev.result))], future: [] }
      };
    });
    if (selectedId === id) setSelectedId(null);
    setActiveMenuId(null);
  }, [selectedId]);

  const assignToGroup = (elementId: string, groupName: string) => {
    if (!state.result) return;
    let groups = [...(state.result.groups || [])];
    let groupId = groupName.trim().toLowerCase().replace(/\s+/g, '-');
    if (!groupName.trim()) { 
      updateElement(elementId, { groupId: undefined });
      commitResult({ ...state.result, elements: state.result.elements.map(el => el.id === elementId ? { ...el, groupId: undefined } : el) });
      return; 
    }
    if (!groups.find(g => g.id === groupId)) groups.push({ id: groupId, name: groupName.trim() });
    const elements = state.result.elements.map(el => el.id === elementId ? { ...el, groupId } : el);
    commitResult({ ...state.result, elements, groups });
  };

  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedId(id);
    e.dataTransfer.setData('elementId', id);
    const dragIcon = document.createElement('div'); dragIcon.style.opacity = '0';
    document.body.appendChild(dragIcon); e.dataTransfer.setDragImage(dragIcon, 0, 0);
  };

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault(); if (draggedId !== targetId) setDropTargetId(targetId);
  };

  const handleDropOnElement = (e: React.DragEvent, targetId: string) => {
    e.preventDefault(); const dragId = e.dataTransfer.getData('elementId');
    if (!dragId || dragId === targetId || !state.result) { setDraggedId(null); setDropTargetId(null); return; }
    const elements = [...state.result.elements];
    const dragIdx = elements.findIndex(el => el.id === dragId);
    const targetIdx = elements.findIndex(el => el.id === targetId);
    if (dragIdx === -1 || targetIdx === -1) return;
    const dragEl = { ...elements[dragIdx], groupId: elements[targetIdx].groupId };
    elements.splice(dragIdx, 1);
    elements.splice(elements.findIndex(el => el.id === targetId) + 1, 0, dragEl);
    commitResult({ ...state.result, elements });
    setDraggedId(null); setDropTargetId(null);
  };

  const handleDropOnGroup = (e: React.DragEvent, groupId?: string) => {
    e.preventDefault(); const dragId = e.dataTransfer.getData('elementId');
    if (!dragId || !state.result) { setDraggedId(null); setDropTargetId(null); return; }
    const elements = [...state.result.elements];
    const dragIdx = elements.findIndex(el => el.id === dragId);
    if (dragIdx === -1) return;
    elements.splice(dragIdx, 1);
    elements.push({ ...state.result.elements[dragIdx], groupId });
    commitResult({ ...state.result, elements });
    setDraggedId(null); setDropTargetId(null);
  };

  const groupedElements = useMemo(() => {
    if (!state.result) return { grouped: {}, ungrouped: [] };
    const grouped: Record<string, UIElement[]> = {};
    const ungrouped: UIElement[] = [];
    state.result.elements.forEach(el => {
      if (el.groupId) { if (!grouped[el.groupId]) grouped[el.groupId] = []; grouped[el.groupId].push(el); }
      else ungrouped.push(el);
    });
    return { grouped, ungrouped };
  }, [state.result]);

  const renderElementCardWrapper = (el: UIElement) => (
    <ElementCard
      key={el.id}
      el={{...el, groupName: state.result?.groups?.find(g => g.id === el.groupId)?.name}}
      isSelected={selectedId === el.id}
      isDragged={draggedId === el.id}
      isDropTarget={dropTargetId === el.id}
      activeMenuId={activeMenuId}
      elementRef={(node: any) => { elementRefs.current[el.id] = node; }}
      onSelect={() => setSelectedId(selectedId === el.id ? null : el.id)}
      onDragStart={(e: any) => handleDragStart(e, el.id)}
      onDragOver={(e: any) => handleDragOver(e, el.id)}
      onDrop={(e: any) => handleDropOnElement(e, el.id)}
      onMouseEnter={() => el.groupId && setHoveredGroupId(el.groupId)}
      onMouseLeave={() => setHoveredGroupId(null)}
      onToggleLock={() => handleToggleLock(el.id)}
      onDelete={() => deleteElement(el.id)}
      onGenerateSnippet={() => {
        const componentName = el.id.replace(/[^a-zA-Z0-9]/g, '') || 'UIElement';
        navigator.clipboard.writeText(`export const ${componentName} = () => <div id="${el.id}">${el.purpose}</div>;`);
        alert('Snippet copied!');
      }}
      onUpdateElement={(updates: any) => updateElement(el.id, updates)}
      onAssignToGroup={(name: string) => assignToGroup(el.id, name)}
      onCommitResult={() => commitResult(state.result!)}
      onToggleMenu={() => setActiveMenuId(activeMenuId === el.id ? null : el.id)}
    />
  );

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[#050507]">
      <header className="h-16 flex items-center justify-between px-6 border-b border-white/10 glass z-50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-cyan-500 rounded flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.5)]"><i className="fas fa-microchip text-white"></i></div>
          <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">NeuroFlow Analyzer</h1>
          
          <div className="flex items-center ml-4 bg-white/5 p-1 rounded-lg border border-white/10 shadow-inner">
            <button onClick={undo} disabled={state.history.past.length === 0} className={`p-2 rounded-md transition-all text-xs font-bold ${state.history.past.length > 0 ? 'text-cyan-400 hover:bg-white/5' : 'text-white/10'}`} title="Undo (Ctrl+Z)"><i className="fas fa-undo"></i></button>
            <div className="w-px h-4 bg-white/10 mx-1"></div>
            <button onClick={redo} disabled={state.history.future.length === 0} className={`p-2 rounded-md transition-all text-xs font-bold ${state.history.future.length > 0 ? 'text-cyan-400 hover:bg-white/5' : 'text-white/10'}`} title="Redo (Ctrl+Shift+Z)"><i className="fas fa-redo"></i></button>
            <div className="w-px h-4 bg-white/10 mx-1"></div>
            
            <button 
              onClick={() => setIsSnapEnabled(!isSnapEnabled)} 
              className={`p-2 px-3 rounded-md transition-all text-xs font-bold flex items-center gap-2
                ${isSnapEnabled ? 'text-cyan-400 bg-cyan-500/10 hover:bg-cyan-500/20' : 'text-white/20 hover:bg-white/5'}`}
              title="Toggle Snapping (S)"
            >
              <i className={`fas fa-magnet ${isSnapEnabled ? 'animate-pulse' : ''}`}></i>
              <span className="uppercase tracking-tighter text-[9px]">{isSnapEnabled ? 'Snap On' : 'Snap Off'}</span>
            </button>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={loadSampleData} className="px-4 py-2 bg-purple-600/20 border border-purple-500/30 rounded-lg text-sm text-purple-300 font-bold"><i className="fas fa-vial mr-2"></i> Sample</button>
          <button onClick={() => fileInputRef.current?.click()} className="px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white/80"><i className="fas fa-upload mr-2"></i> Upload</button>
          <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileChange} />
          <button onClick={runAnalysis} disabled={!state.image || state.isAnalyzing} className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all shadow-lg ${state.isAnalyzing ? 'bg-cyan-500/20 text-cyan-500/50' : state.image ? 'bg-cyan-500 text-white' : 'bg-white/5 text-white/30'}`}>
            {state.isAnalyzing ? <><i className="fas fa-spinner fa-spin mr-2"></i> Analyzing</> : <><i className="fas fa-wand-magic-sparkles mr-2"></i> Analyze</>}
          </button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <div className="flex-1 relative bg-black flex items-center justify-center p-8 overflow-auto" onClick={() => { setSelectedId(null); setActiveMenuId(null); }}>
          {!state.image ? (
            <div onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }} className="w-full max-w-lg aspect-video border-2 border-dashed border-white/10 rounded-2xl flex flex-col items-center justify-center gap-4 cursor-pointer hover:border-cyan-500/50 hover:bg-white/5 group">
              <i className="fas fa-image text-5xl text-white/20 group-hover:text-cyan-500/50 transition-colors"></i>
              <div className="text-center"><p className="text-lg font-medium text-white/60">Upload UI Design</p></div>
            </div>
          ) : (
            <div className="relative group max-h-full">
              {state.image === SAMPLE_IMAGE_BASE64 ? (
                <div className="w-[800px] h-[600px] bg-[#0f0f12] border border-white/5 rounded-lg flex items-center justify-center relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-48 h-full bg-[#16161a] border-r border-white/5" />
                  <div className="absolute top-0 left-48 right-0 h-16 bg-[#1a1a1e] border-b border-white/5" />
                  <div className="grid grid-cols-2 gap-6 p-10 ml-48 mt-16 w-full"><div className="h-40 bg-[#22222a] rounded-xl" /><div className="h-40 bg-[#22222a] rounded-xl" /></div>
                </div>
              ) : <img src={state.image} className={`max-h-full w-auto shadow-2xl rounded-lg object-contain ${state.isAnalyzing ? 'opacity-40 grayscale-[0.5]' : ''}`} alt="UI" />}
              {state.result && (
                <OverlayManager 
                  elements={state.result.elements} 
                  selectedId={selectedId} 
                  onSelect={(id) => { setSelectedId(id); setActiveMenuId(null); }} 
                  onResizeUpdate={handleFinalResize}
                  onToggleLock={handleToggleLock}
                  onDelete={deleteElement}
                  snapEnabled={isSnapEnabled}
                />
              )}
            </div>
          )}
        </div>

        <aside className="w-80 border-l border-white/10 glass flex flex-col relative">
          <div className="p-3 border-b border-white/10 flex flex-col gap-2">
            <h2 className="text-xs font-black uppercase tracking-widest text-white/40 flex items-center gap-2"><i className="fas fa-layer-group text-cyan-400"></i> Explorer</h2>
            <div className="flex items-center gap-1.5">
              <button onClick={handleAutoGroup} disabled={!state.result || isGrouping} className="flex-1 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/20 text-cyan-400 py-1 rounded text-[9px] font-black uppercase tracking-widest transition-all">
                {isGrouping ? <i className="fas fa-spinner fa-spin"></i> : 'Auto Group'}
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-2 custom-scrollbar">
            {state.result && (
              <div className="space-y-3 pb-20">
                {state.result.groups?.map(group => (
                  <div key={group.id} className={`space-y-1 rounded-lg p-1 ${hoveredGroupId === group.id ? 'bg-white/[0.03]' : ''}`}>
                    <div onClick={() => setCollapsedGroups(prev => { const n = new Set(prev); if (n.has(group.id)) n.delete(group.id); else n.add(group.id); return n; })} onDragOver={(e) => handleDragOver(e, group.id)} onDrop={(e) => handleDropOnGroup(e, group.id)} className={`flex items-center gap-2 px-2 py-1.5 cursor-pointer hover:bg-white/5 rounded-md transition-all ${dropTargetId === group.id ? 'bg-cyan-400/10 border-cyan-400/20' : ''}`}>
                      <i className={`fas fa-caret-down text-[10px] transition-transform ${collapsedGroups.has(group.id) ? '-rotate-90' : ''}`}></i>
                      <span className="text-[10px] font-black uppercase tracking-widest text-white/50">{group.name}</span>
                    </div>
                    {!collapsedGroups.has(group.id) && <div className="pl-3 space-y-0.5 border-l border-white/5 ml-2 mt-1">{groupedElements.grouped[group.id]?.map(renderElementCardWrapper)}</div>}
                  </div>
                ))}
                <div onDragOver={(e) => handleDragOver(e, 'ungrouped')} onDrop={(e) => handleDropOnGroup(e, undefined)} className="space-y-1 p-1">
                  <div className="flex items-center gap-2 px-2 py-1.5 text-white/30 italic text-[10px] uppercase font-black tracking-widest">Loose Elements</div>
                  <div className="space-y-0.5">{groupedElements.ungrouped.map(renderElementCardWrapper)}</div>
                </div>
              </div>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
};

export default App;
