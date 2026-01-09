
import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import { AppState, UIElement, UIGroup } from './types';
import { analyzeUI, autoGroupElements } from './services/geminiService';
import { OverlayManager } from './components/OverlayManager';
import { SAMPLE_IMAGE_BASE64, SAMPLE_RESULT } from './services/mockData';

const App: React.FC = () => {
  const [state, setState] = useState<AppState>({
    image: null,
    isAnalyzing: false,
    result: null,
    error: null,
  });
  const [isGrouping, setIsGrouping] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredGroupId, setHoveredGroupId] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const elementRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (selectedId && state.result) {
      const element = state.result.elements.find(el => el.id === selectedId);
      if (element && element.groupId) {
        setCollapsedGroups(prev => {
          if (prev.has(element.groupId!)) {
            const next = new Set(prev);
            next.delete(element.groupId!);
            return next;
          }
          return prev;
        });
      }

      const timer = setTimeout(() => {
        const el = elementRefs.current[selectedId];
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [selectedId, state.result]);

  const loadSampleData = () => {
    setState({
      image: SAMPLE_IMAGE_BASE64,
      isAnalyzing: false,
      result: JSON.parse(JSON.stringify(SAMPLE_RESULT)), // Deep copy
      error: null
    });
    setSelectedId(null);
    setCollapsedGroups(new Set());
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setState({
          image: event.target?.result as string,
          isAnalyzing: false,
          result: null,
          error: null,
        });
        setSelectedId(null);
        setCollapsedGroups(new Set());
      };
      reader.readAsDataURL(file);
    }
  };

  const runAnalysis = async () => {
    if (!state.image) return;
    setState(prev => ({ ...prev, isAnalyzing: true, error: null }));
    try {
      const result = await analyzeUI(state.image);
      const finalResult = { ...result, groups: result.groups || [] };
      setState(prev => ({ ...prev, isAnalyzing: false, result: finalResult, error: null }));
    } catch (err: any) {
      setState(prev => ({ ...prev, isAnalyzing: false, error: err.message }));
    }
  };

  const handleAutoGroup = async () => {
    if (!state.image || !state.result || state.result.elements.length === 0) return;
    setIsGrouping(true);
    try {
      const groupedResult = await autoGroupElements(state.image, state.result.elements);
      setState(prev => ({
        ...prev,
        result: {
          ...prev.result!,
          elements: groupedResult.elements,
          groups: groupedResult.groups
        }
      }));
    } catch (err: any) {
      alert(`Auto-grouping failed: ${err.message}`);
    } finally {
      setIsGrouping(false);
    }
  };

  const updateElement = (id: string, updates: Partial<UIElement>) => {
    setState(prev => {
      if (!prev.result) return prev;
      const updatedElements = prev.result.elements.map(el => 
        el.id === id ? { ...el, ...updates } : el
      );
      return {
        ...prev,
        result: { ...prev.result, elements: updatedElements }
      };
    });
  };

  const deleteElement = (id: string) => {
    if (!state.result) return;
    const element = state.result.elements.find(el => el.id === id);
    if (element?.isLocked) {
      alert("Element is locked. Unlock it first to delete.");
      return;
    }
    if (!window.confirm(`Are you sure you want to remove element "${id}"?`)) return;

    const updatedElements = state.result.elements.filter(el => el.id !== id);
    setState(prev => ({
      ...prev,
      result: prev.result ? { ...prev.result, elements: updatedElements } : null
    }));
    if (selectedId === id) setSelectedId(null);
    setActiveMenuId(null);
  };

  const assignToGroup = (elementId: string, groupName: string) => {
    if (!state.result) return;
    const element = state.result.elements.find(el => el.id === elementId);
    if (element?.isLocked) return;
    
    let groups = [...(state.result.groups || [])];
    let groupId = groupName.trim().toLowerCase().replace(/\s+/g, '-');
    
    if (!groupName.trim()) {
      updateElement(elementId, { groupId: undefined });
      return;
    }

    if (!groups.find(g => g.id === groupId)) {
      groups.push({ id: groupId, name: groupName.trim() });
    }

    const updatedElements = state.result.elements.map(el => 
      el.id === elementId ? { ...el, groupId } : el
    );

    setState(prev => ({
      ...prev,
      result: prev.result ? { ...prev.result, elements: updatedElements, groups } : null
    }));
  };

  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedId(id);
    e.dataTransfer.setData('elementId', id);
    e.dataTransfer.effectAllowed = 'move';
    const dragIcon = document.createElement('div');
    dragIcon.style.opacity = '0';
    document.body.appendChild(dragIcon);
    e.dataTransfer.setDragImage(dragIcon, 0, 0);
  };

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (draggedId !== targetId) setDropTargetId(targetId);
  };

  const handleDropOnElement = (e: React.DragEvent, targetElementId: string) => {
    e.preventDefault();
    const draggedElementId = e.dataTransfer.getData('elementId');
    if (!draggedElementId || draggedElementId === targetElementId || !state.result) {
      setDraggedId(null);
      setDropTargetId(null);
      return;
    }

    const elements = [...state.result.elements];
    const draggedIdx = elements.findIndex(el => el.id === draggedElementId);
    const targetIdx = elements.findIndex(el => el.id === targetElementId);
    
    if (draggedIdx === -1 || targetIdx === -1) {
      setDraggedId(null);
      setDropTargetId(null);
      return;
    }

    const targetElement = elements[targetIdx];
    const draggedElement = elements[draggedIdx];
    draggedElement.groupId = targetElement.groupId;
    
    elements.splice(draggedIdx, 1);
    const newTargetIdx = elements.findIndex(el => el.id === targetElementId);
    elements.splice(newTargetIdx + 1, 0, draggedElement);

    setState(prev => ({
      ...prev,
      result: prev.result ? { ...prev.result, elements } : null
    }));
    
    setDraggedId(null);
    setDropTargetId(null);
  };

  const handleDropOnGroup = (e: React.DragEvent, groupId?: string) => {
    e.preventDefault();
    const draggedElementId = e.dataTransfer.getData('elementId');
    if (!draggedElementId || !state.result) {
      setDraggedId(null);
      setDropTargetId(null);
      return;
    }

    const elements = [...state.result.elements];
    const draggedIdx = elements.findIndex(el => el.id === draggedElementId);
    if (draggedIdx === -1) {
      setDraggedId(null);
      setDropTargetId(null);
      return;
    }

    const draggedElement = elements[draggedIdx];
    draggedElement.groupId = groupId;
    elements.splice(draggedIdx, 1);
    elements.push(draggedElement);

    setState(prev => ({
      ...prev,
      result: prev.result ? { ...prev.result, elements } : null
    }));

    setDraggedId(null);
    setDropTargetId(null);
  };

  const toggleGroupCollapse = (groupId: string) => {
    setCollapsedGroups(prev => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  const expandAll = () => setCollapsedGroups(new Set());
  const collapseAll = () => {
    if (state.result?.groups) {
      setCollapsedGroups(new Set(state.result.groups.map(g => g.id)));
    }
  };

  const groupedElements = useMemo(() => {
    if (!state.result) return { grouped: {}, ungrouped: [] };
    const groupsMap: Record<string, UIElement[]> = {};
    const ungrouped: UIElement[] = [];
    state.result.elements.forEach(el => {
      if (el.groupId) {
        if (!groupsMap[el.groupId]) groupsMap[el.groupId] = [];
        groupsMap[el.groupId].push(el);
      } else {
        ungrouped.push(el);
      }
    });
    return { grouped: groupsMap, ungrouped };
  }, [state.result]);

  const copyJson = () => {
    if (!state.result) return;
    navigator.clipboard.writeText(JSON.stringify(state.result, null, 2));
    alert('Full structural JSON copied to clipboard');
  };

  const generateReactSnippet = (el: UIElement) => {
    const componentName = el.id.replace(/[^a-zA-Z0-9]/g, '') || 'UIElement';
    let jsx = '';
    switch (el.type) {
      case 'Input_Field': jsx = `<input type="text" id="${el.id}" placeholder="${el.id}" className="w-full p-2 border rounded" aria-label="${el.purpose}" />`; break;
      case 'Action_Button': jsx = `<button id="${el.id}" className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors" title="${el.purpose}">${el.id}</button>`; break;
      case 'Data_Display': jsx = `<div id="${el.id}" className="p-4 bg-gray-50 border rounded" aria-description="${el.purpose}">\n      {/* ${el.purpose} */}\n      <span className="text-sm font-medium text-gray-700">${el.id} Content</span>\n    </div>`; break;
      case 'Navigation_Element': jsx = `<nav id="${el.id}" className="flex gap-4 items-center" aria-label="${el.purpose}">\n      <a href="#" className="hover:underline">${el.id} Link</a>\n    </nav>`; break;
      case 'Media_Container': jsx = `<div id="${el.id}" className="aspect-video bg-gray-200 rounded flex items-center justify-center overflow-hidden" title="${el.purpose}">\n      <span className="text-gray-400">${el.id} Media</span>\n    </div>`; break;
      default: jsx = `<div id="${el.id}">${el.id}</div>`;
    }
    const snippet = `import React from 'react';\n\nexport const ${componentName}: React.FC = () => {\n  return (\n    ${jsx}\n  );\n};`;
    navigator.clipboard.writeText(snippet);
    alert(`${el.id} React snippet copied!`);
  };

  const renderElementCard = (el: UIElement) => (
    <div 
      key={el.id}
      ref={node => { elementRefs.current[el.id] = node; }}
      draggable
      onDragStart={(e) => handleDragStart(e, el.id)}
      onDragOver={(e) => handleDragOver(e, el.id)}
      onDrop={(e) => handleDropOnElement(e, el.id)}
      onMouseEnter={() => el.groupId && setHoveredGroupId(el.groupId)}
      onMouseLeave={() => setHoveredGroupId(null)}
      onClick={() => setSelectedId(selectedId === el.id ? null : el.id)}
      className={`p-2 rounded-md border transition-all cursor-grab active:cursor-grabbing mb-1 relative group
        ${selectedId === el.id 
          ? 'border-cyan-500 bg-cyan-500/15 ring-1 ring-cyan-500 shadow-lg z-10' 
          : 'border-white/5 bg-white/5 hover:border-white/20 hover:bg-white/[0.08]'}
        ${draggedId === el.id ? 'opacity-20 scale-95' : 'opacity-100 scale-100'}
        ${dropTargetId === el.id ? 'border-cyan-400 border-dashed bg-cyan-400/5 translate-y-1' : ''}`}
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
            onClick={(e) => { e.stopPropagation(); setActiveMenuId(activeMenuId === el.id ? null : el.id); }}
            className={`p-1 rounded hover:bg-white/10 transition-colors pointer-events-auto ${activeMenuId === el.id ? 'text-cyan-400 bg-white/10' : 'text-white/20'}`}
          >
            <i className="fas fa-ellipsis-v text-[9px]"></i>
          </button>
        </div>
      </div>
      
      {activeMenuId === el.id && (
        <div className="absolute right-2 top-8 w-36 bg-[#16161e] border border-white/10 rounded-lg shadow-2xl z-[60] overflow-hidden" onClick={(e) => e.stopPropagation()}>
          <button onClick={() => { updateElement(el.id, { isLocked: !el.isLocked }); setActiveMenuId(null); }} className="w-full text-left px-3 py-1.5 text-[10px] hover:bg-white/5 flex items-center gap-2 border-b border-white/5">
            <i className={`fas ${el.isLocked ? 'fa-unlock' : 'fa-lock'} w-3`}></i>
            {el.isLocked ? 'Unlock' : 'Lock'}
          </button>
          <button onClick={() => deleteElement(el.id)} disabled={el.isLocked} className={`w-full text-left px-3 py-1.5 text-[10px] flex items-center gap-2 border-b border-white/5 ${el.isLocked ? 'text-white/20' : 'hover:bg-red-500/20 text-red-400'}`}>
            <i className="fas fa-trash-alt w-3"></i> Delete
          </button>
          <button onClick={() => { setSelectedId(el.id); setActiveMenuId(null); }} className="w-full text-left px-3 py-1.5 text-[10px] hover:bg-white/5 flex items-center gap-2">
            <i className="fas fa-expand w-3"></i> Details
          </button>
        </div>
      )}

      {selectedId === el.id ? (
        <div className="mt-2 space-y-2 border-t border-white/10 pt-2" onClick={(e) => e.stopPropagation()}>
          <div>
            <textarea
              className="w-full bg-black/40 border border-white/10 rounded p-1.5 text-[10px] text-white/80 focus:border-cyan-500/50 outline-none resize-none h-12 custom-scrollbar disabled:opacity-50"
              value={el.purpose}
              disabled={el.isLocked}
              onChange={(e) => updateElement(el.id, { purpose: e.target.value })}
              placeholder="Purpose..."
            />
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Group..."
              disabled={el.isLocked}
              className="flex-1 bg-black/40 border border-white/10 rounded px-1.5 py-1 text-[10px] text-white/90 focus:border-cyan-500/50 outline-none disabled:opacity-50"
              defaultValue={state.result?.groups?.find(g => g.id === el.groupId)?.name || ''}
              onKeyDown={(e) => { if (e.key === 'Enter') assignToGroup(el.id, (e.target as HTMLInputElement).value); }}
              onBlur={(e) => assignToGroup(el.id, e.target.value)}
            />
          </div>

          <div className="grid grid-cols-4 gap-1">
            {el.box_2d.map((val, idx) => (
              <input
                key={idx}
                type="number"
                min="0"
                max="1000"
                disabled={el.isLocked}
                className="bg-black/40 border border-white/10 rounded p-1 text-[9px] text-cyan-400 text-center focus:border-cyan-500/50 outline-none disabled:opacity-50"
                value={val}
                onChange={(e) => {
                  const newBox = [...el.box_2d] as [number, number, number, number];
                  newBox[idx] = parseInt(e.target.value) || 0;
                  updateElement(el.id, { box_2d: newBox });
                }}
              />
            ))}
          </div>
          
          <button onClick={() => generateReactSnippet(el)} className="w-full bg-cyan-500 hover:bg-cyan-400 text-white text-[9px] font-black py-1 rounded transition-colors uppercase tracking-widest">
            React Snippet
          </button>
        </div>
      ) : (
        <p className="text-[9px] text-white/30 truncate pointer-events-none italic">{el.purpose}</p>
      )}
    </div>
  );

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[#050507]">
      <header className="h-16 flex items-center justify-between px-6 border-b border-white/10 glass z-50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-cyan-500 rounded flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.5)]">
            <i className="fas fa-microchip text-white"></i>
          </div>
          <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
            NeuroFlow Interface Analyzer
          </h1>
        </div>
        
        <div className="flex items-center gap-3">
          <button 
            onClick={loadSampleData} 
            className="px-4 py-2 bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/30 rounded-lg text-sm transition-all text-purple-300 font-bold"
          >
            <i className="fas fa-vial mr-2"></i> Load Sample
          </button>

          <button onClick={() => fileInputRef.current?.click()} className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-sm transition-all text-white/80">
            <i className="fas fa-upload mr-2"></i> Upload Image
          </button>
          <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileChange} />
          
          <button
            onClick={runAnalysis}
            disabled={!state.image || state.isAnalyzing}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all shadow-lg
              ${state.isAnalyzing 
                ? 'bg-cyan-500/20 text-cyan-500/50 cursor-not-allowed' 
                : state.image 
                  ? 'bg-cyan-500 hover:bg-cyan-400 text-white shadow-cyan-500/20' 
                  : 'bg-white/5 text-white/30 cursor-not-allowed'}`}
          >
            {state.isAnalyzing ? <span className="flex items-center gap-2"><i className="fas fa-spinner fa-spin"></i> Analyzing...</span> : <span className="flex items-center gap-2"><i className="fas fa-wand-magic-sparkles"></i> Start Analysis</span>}
          </button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <div className="flex-1 relative bg-black flex items-center justify-center p-8 overflow-auto" onClick={() => { setSelectedId(null); setActiveMenuId(null); }}>
          {!state.image ? (
            <div onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }} className="w-full max-w-lg aspect-video border-2 border-dashed border-white/10 rounded-2xl flex flex-col items-center justify-center gap-4 cursor-pointer hover:border-cyan-500/50 hover:bg-white/5 transition-all group">
              <i className="fas fa-image text-5xl text-white/20 group-hover:text-cyan-500/50 transition-colors"></i>
              <div className="text-center">
                <p className="text-lg font-medium text-white/60">Upload UI Design Image</p>
                <p className="text-sm text-white/30">Drag and drop or click to browse</p>
              </div>
            </div>
          ) : (
            <div className="relative group max-h-full">
              {state.image === SAMPLE_IMAGE_BASE64 ? (
                <div className="w-[800px] h-[600px] bg-[#0f0f12] border border-white/5 rounded-lg flex items-center justify-center relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-48 h-full bg-[#16161a] border-r border-white/5" />
                  <div className="absolute top-0 left-48 right-0 h-16 bg-[#1a1a1e] border-b border-white/5" />
                  <div className="grid grid-cols-2 gap-6 p-10 ml-48 mt-16 w-full">
                    <div className="h-40 bg-[#22222a] rounded-xl border border-white/5" />
                    <div className="h-40 bg-[#22222a] rounded-xl border border-white/5" />
                  </div>
                  <span className="absolute bottom-4 right-4 text-[10px] text-white/10 uppercase font-black tracking-widest">Mock Dashboard Environment</span>
                </div>
              ) : (
                <img src={state.image} className={`max-h-full w-auto shadow-2xl rounded-lg object-contain transition-opacity duration-500 ${state.isAnalyzing ? 'opacity-40 grayscale-[0.5]' : 'opacity-100'}`} alt="UI for analysis" />
              )}
              {state.result && (
                <OverlayManager 
                  elements={state.result.elements} 
                  selectedId={selectedId} 
                  onSelect={(id) => { setSelectedId(id); setActiveMenuId(null); }} 
                  onResize={(id, box) => updateElement(id, { box_2d: box })}
                />
              )}
            </div>
          )}
        </div>

        <aside className="w-80 border-l border-white/10 glass flex flex-col relative">
          <div className="p-3 border-b border-white/10 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-black uppercase tracking-widest text-white/40 flex items-center gap-2">
                <i className="fas fa-layer-group text-cyan-400"></i> Explorer
              </h2>
              <button onClick={copyJson} className="p-1.5 hover:bg-white/5 rounded-md text-white/40 hover:text-white transition-colors" title="Copy JSON"><i className="fas fa-file-code text-xs"></i></button>
            </div>
            
            <div className="flex items-center gap-1.5">
              <button 
                onClick={handleAutoGroup} 
                disabled={!state.result || isGrouping}
                className="flex-1 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/20 text-cyan-400 py-1 rounded text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5"
              >
                {isGrouping ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-wand-sparkles"></i>}
                {isGrouping ? 'Grouping' : 'Auto Group'}
              </button>
              <div className="flex items-center gap-0.5">
                <button onClick={expandAll} className="p-1.5 hover:bg-white/5 rounded text-white/30 hover:text-cyan-400 transition-colors" title="Expand All">
                  <i className="fas fa-angles-down text-[10px]"></i>
                </button>
                <button onClick={collapseAll} className="p-1.5 hover:bg-white/5 rounded text-white/30 hover:text-cyan-400 transition-colors" title="Collapse All">
                  <i className="fas fa-angles-up text-[10px]"></i>
                </button>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 custom-scrollbar">
            {!state.result ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-white/10">
                <i className={`fas ${state.isAnalyzing ? 'fa-spinner fa-spin' : 'fa-search-nodes'} text-3xl mb-3`}></i>
                <p className="text-[10px] uppercase tracking-widest leading-relaxed">
                  {state.isAnalyzing ? 'Mapping Structural Data' : 'Upload and run analysis'}
                </p>
              </div>
            ) : (
              <div className="space-y-3 pb-20">
                {state.result.groups?.map(group => (
                  <div 
                    key={group.id} 
                    className={`space-y-1 transition-all duration-300 rounded-lg p-1 ${hoveredGroupId === group.id ? 'bg-white/[0.03] shadow-[inset_0_0_20px_rgba(6,182,212,0.03)]' : ''}`}
                  >
                    <div 
                      onClick={() => toggleGroupCollapse(group.id)} 
                      onDragOver={(e) => handleDragOver(e, group.id)}
                      onDrop={(e) => handleDropOnGroup(e, group.id)}
                      className={`flex items-center gap-2 px-2 py-1.5 cursor-pointer hover:bg-white/5 rounded-md transition-all group/header
                        ${dropTargetId === group.id ? 'bg-cyan-400/10 border border-cyan-400/20 ring-1 ring-cyan-400/30' : 'border border-transparent'}
                        ${hoveredGroupId === group.id ? 'border-l-2 border-l-cyan-500/50 pl-1.5' : ''}`}
                    >
                      <i className={`fas fa-caret-down text-[10px] transition-transform ${collapsedGroups.has(group.id) ? '-rotate-90' : ''} ${hoveredGroupId === group.id ? 'text-cyan-400' : 'text-cyan-500/50'}`}></i>
                      <span className={`text-[10px] font-black uppercase tracking-widest transition-colors ${hoveredGroupId === group.id ? 'text-cyan-400' : 'text-white/50 group-hover/header:text-cyan-400'}`}>
                        {group.name}
                      </span>
                      <span className={`text-[9px] ml-auto font-bold transition-colors ${hoveredGroupId === group.id ? 'text-cyan-400/80' : 'text-white/20'}`}>
                        {groupedElements.grouped[group.id]?.length || 0}
                      </span>
                    </div>
                    {!collapsedGroups.has(group.id) && (
                      <div className={`pl-3 space-y-0.5 border-l ml-2 mt-1 transition-colors ${hoveredGroupId === group.id ? 'border-cyan-500/20' : 'border-white/5'}`}>
                        {groupedElements.grouped[group.id]?.map(renderElementCard)}
                        {groupedElements.grouped[group.id]?.length === 0 && (
                          <div className="py-2 text-center border border-dashed border-white/5 rounded text-[8px] text-white/10 uppercase tracking-widest">
                            Empty
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                
                <div 
                  className={`space-y-1 p-1 rounded-md transition-all ${dropTargetId === 'ungrouped' ? 'bg-cyan-400/5 ring-1 ring-cyan-400/20' : ''}`}
                  onDragOver={(e) => handleDragOver(e, 'ungrouped')}
                  onDrop={(e) => handleDropOnGroup(e, undefined)}
                >
                  <div className="flex items-center gap-2 px-2 py-1.5">
                    <i className="fas fa-layer-group text-[10px] text-white/20"></i>
                    <span className="text-[10px] font-black uppercase tracking-widest text-white/30 italic">Loose Elements</span>
                    <span className="text-[9px] text-white/20 ml-auto font-bold">{groupedElements.ungrouped.length}</span>
                  </div>
                  <div className="space-y-0.5">
                    {groupedElements.ungrouped.map(renderElementCard)}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="p-3 bg-black/60 border-t border-white/5">
            <div className="flex items-center gap-2 mb-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.8)] animate-pulse"></div>
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-white/40">NeuroFlow v1.0</span>
            </div>
            <p className="text-[9px] text-white/20 leading-snug text-balance">Drag to reorder/group. Hover child to highlight group. Select to edit. Click image box to drag/resize.</p>
          </div>
        </aside>
      </main>

      <div className="h-7 bg-black/90 flex items-center px-4 border-t border-white/5 text-[9px] text-white/30 gap-6 uppercase tracking-widest font-bold">
        <span className="flex items-center gap-2">
          {state.isAnalyzing && <i className="fas fa-circle-notch fa-spin text-cyan-500"></i>}
          Status: {state.isAnalyzing ? 'Scanning' : isGrouping ? 'Clustering' : state.result ? 'Verified' : 'Ready'}
        </span>
        {state.result && (
          <>
            <span className="text-white/20">|</span>
            <span>Elements: {state.result.elements.length}</span>
            <span>Layers: {state.result.groups?.length || 0}</span>
            <span className="ml-auto flex items-center gap-1.5 text-cyan-500/50 italic font-medium"><i className="fas fa-microchip"></i> Structural Map Synced</span>
          </>
        )}
      </div>
    </div>
  );
};

export default App;
