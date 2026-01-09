
import React, { useState, useEffect, useRef } from 'react';
import { UIElement, UIElementType } from '../types';

interface OverlayManagerProps {
  elements: UIElement[];
  onSelect: (id: string | null) => void;
  onResize: (id: string, newBox: [number, number, number, number]) => void;
  selectedId: string | null;
}

type HandleType = 'tl' | 'tr' | 'bl' | 'br' | 't' | 'b' | 'l' | 'r' | 'move';

const SNAP_THRESHOLD = 12; // Units in 0-1000 scale
const GRID_SIZE = 10;

const getTypeColor = (type: UIElementType, isActive: boolean) => {
  if (isActive) return 'border-cyan-400 bg-cyan-400/20 ring-2 ring-cyan-500 shadow-[0_0_25px_rgba(6,182,212,0.6)]';
  switch (type) {
    case 'Input_Field': return 'border-blue-500/50 bg-blue-500/10 hover:border-blue-400';
    case 'Action_Button': return 'border-green-500/50 bg-green-500/10 hover:border-green-400';
    case 'Data_Display': return 'border-purple-500/50 bg-purple-500/10 hover:border-purple-400';
    case 'Navigation_Element': return 'border-orange-500/50 bg-orange-500/10 hover:border-orange-400';
    case 'Media_Container': return 'border-red-500/50 bg-red-500/10 hover:border-red-400';
    default: return 'border-gray-500/50 bg-gray-500/10 hover:border-gray-400';
  }
};

export const OverlayManager: React.FC<OverlayManagerProps> = ({ elements, onSelect, onResize, selectedId }) => {
  const [interaction, setInteraction] = useState<{ 
    id: string; 
    type: 'resize' | 'move';
    handle?: HandleType; 
    initialBox: [number, number, number, number]; 
    initialMouse: { x: number; y: number } 
  } | null>(null);
  
  const [snapLines, setSnapLines] = useState<{ x: number[]; y: number[] }>({ x: [], y: [] });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!interaction || !containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const deltaX = ((e.clientX - interaction.initialMouse.x) / rect.width) * 1000;
      const deltaY = ((e.clientY - interaction.initialMouse.y) / rect.height) * 1000;

      let [ymin, xmin, ymax, xmax] = [...interaction.initialBox];
      const otherElements = elements.filter(el => el.id !== interaction.id);
      const activeSnaps = { x: [] as number[], y: [] as number[] };

      const getSnappedValue = (val: number, dimension: 'y' | 'x') => {
        // Snap to other elements
        for (const el of otherElements) {
          const edges = dimension === 'y' ? [el.box_2d[0], el.box_2d[2]] : [el.box_2d[1], el.box_2d[3]];
          for (const edge of edges) {
            if (Math.abs(val - edge) < SNAP_THRESHOLD) {
              activeSnaps[dimension].push(edge);
              return edge;
            }
          }
        }
        // Snap to grid
        const gridVal = Math.round(val / GRID_SIZE) * GRID_SIZE;
        if (Math.abs(val - gridVal) < SNAP_THRESHOLD / 2) {
          return gridVal;
        }
        return val;
      };

      if (interaction.type === 'move') {
        const h = ymax - ymin;
        const w = xmax - xmin;
        
        let targetYmin = ymin + deltaY;
        let targetXmin = xmin + deltaX;

        // Snapping for moving (snap all 4 edges)
        const snapY1 = getSnappedValue(targetYmin, 'y');
        const snapY2 = getSnappedValue(targetYmin + h, 'y');
        const snapX1 = getSnappedValue(targetXmin, 'x');
        const snapX2 = getSnappedValue(targetXmin + w, 'x');

        if (snapY1 !== targetYmin) targetYmin = snapY1;
        else if (snapY2 !== (targetYmin + h)) targetYmin = snapY2 - h;

        if (snapX1 !== targetXmin) targetXmin = snapX1;
        else if (snapX2 !== (targetXmin + w)) targetXmin = snapX2 - w;

        ymin = Math.max(0, Math.min(targetYmin, 1000 - h));
        xmin = Math.max(0, Math.min(targetXmin, 1000 - w));
        ymax = ymin + h;
        xmax = xmin + w;
      } else {
        // Resizing logic
        switch (interaction.handle) {
          case 'tl': ymin = getSnappedValue(ymin + deltaY, 'y'); xmin = getSnappedValue(xmin + deltaX, 'x'); break;
          case 'tr': ymin = getSnappedValue(ymin + deltaY, 'y'); xmax = getSnappedValue(xmax + deltaX, 'x'); break;
          case 'bl': ymax = getSnappedValue(ymax + deltaY, 'y'); xmin = getSnappedValue(xmin + deltaX, 'x'); break;
          case 'br': ymax = getSnappedValue(ymax + deltaY, 'y'); xmax = getSnappedValue(xmax + deltaX, 'x'); break;
          case 't': ymin = getSnappedValue(ymin + deltaY, 'y'); break;
          case 'b': ymax = getSnappedValue(ymax + deltaY, 'y'); break;
          case 'l': xmin = getSnappedValue(xmin + deltaX, 'x'); break;
          case 'r': xmax = getSnappedValue(xmax + deltaX, 'x'); break;
        }

        // Constraints
        ymin = Math.max(0, Math.min(ymin, ymax - 20));
        xmin = Math.max(0, Math.min(xmin, xmax - 20));
        ymax = Math.min(1000, Math.max(ymax, ymin + 20));
        xmax = Math.min(1000, Math.max(xmax, xmin + 20));
      }

      setSnapLines(activeSnaps);
      onResize(interaction.id, [Math.round(ymin), Math.round(xmin), Math.round(ymax), Math.round(xmax)]);
    };

    const handleMouseUp = () => {
      setInteraction(null);
      setSnapLines({ x: [], y: [] });
    };

    if (interaction) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [interaction, onResize, elements]);

  const startInteraction = (e: React.MouseEvent, id: string, type: 'resize' | 'move', box: [number, number, number, number], handle?: HandleType) => {
    e.stopPropagation();
    e.preventDefault();
    onSelect(id);
    setInteraction({
      id,
      type,
      handle,
      initialBox: box,
      initialMouse: { x: e.clientX, y: e.clientY }
    });
  };

  return (
    <div ref={containerRef} className="absolute inset-0 pointer-events-none overflow-hidden select-none">
      {/* Snap Guidelines */}
      {snapLines.y.map((y, i) => (
        <div key={`y-${i}`} className="absolute left-0 right-0 border-t border-cyan-400/60 border-dashed z-50 shadow-[0_0_10px_rgba(6,182,212,0.4)]" style={{ top: `${y / 10}%` }} />
      ))}
      {snapLines.x.map((x, i) => (
        <div key={`x-${i}`} className="absolute top-0 bottom-0 border-l border-cyan-400/60 border-dashed z-50 shadow-[0_0_10px_rgba(6,182,212,0.4)]" style={{ left: `${x / 10}%` }} />
      ))}

      {elements.map((el) => {
        const [ymin, xmin, ymax, xmax] = el.box_2d;
        const isSelected = selectedId === el.id;
        const isActive = interaction?.id === el.id;
        const isLocked = el.isLocked;

        return (
          <div
            key={el.id}
            style={{
              top: `${ymin / 10}%`,
              left: `${xmin / 10}%`,
              height: `${(ymax - ymin) / 10}%`,
              width: `${(xmax - xmin) / 10}%`,
            }}
            className={`absolute border-2 transition-all cursor-pointer pointer-events-auto group ${getTypeColor(el.type, isActive)} 
              ${isSelected ? 'z-30 border-white border-[3px] shadow-[0_0_30px_rgba(6,182,212,0.7)] animate-focus-pulse' : 'z-10 hover:z-20'}
              ${isActive ? 'z-40 scale-[1.002]' : ''}`}
            onMouseDown={(e) => !isLocked && isSelected && startInteraction(e, el.id, 'move', el.box_2d)}
            onClick={(e) => { e.stopPropagation(); onSelect(isSelected ? null : el.id); }}
          >
            {/* Context Label */}
            <div className={`absolute -top-8 left-0 bg-[#0a0a0c]/95 text-[10px] px-2.5 py-1 rounded shadow-2xl whitespace-nowrap opacity-0 group-hover:opacity-100 transition-all flex items-center gap-2 border border-white/20 backdrop-blur-md ${isSelected ? 'opacity-100 translate-y-[-2px] ring-1 ring-cyan-500/50 z-40' : ''}`}>
              <span className={`font-black uppercase tracking-widest ${
                el.type === 'Input_Field' ? 'text-blue-400' : 
                el.type === 'Action_Button' ? 'text-green-400' :
                el.type === 'Data_Display' ? 'text-purple-400' :
                el.type === 'Navigation_Element' ? 'text-orange-400' :
                'text-red-400'
              }`}>{el.type.replace('_', ' ')}</span>
              <span className="text-white font-bold">{el.id}</span>
              {isLocked && <i className="fas fa-lock text-[8px] text-white/40 ml-1"></i>}
              {isActive && <span className="text-cyan-400 animate-pulse text-[8px] ml-1 uppercase font-black tracking-tighter">Syncing...</span>}
            </div>

            {/* Selection/Interaction Handles */}
            {isSelected && !isLocked && (
              <>
                {/* Corner Handles */}
                <div onMouseDown={(e) => startInteraction(e, el.id, 'resize', el.box_2d, 'tl')} className="absolute -top-3 -left-3 w-6 h-6 bg-white border-[3px] border-cyan-500 rounded-sm cursor-nwse-resize z-50 hover:bg-cyan-400 transition-colors shadow-xl" />
                <div onMouseDown={(e) => startInteraction(e, el.id, 'resize', el.box_2d, 'tr')} className="absolute -top-3 -right-3 w-6 h-6 bg-white border-[3px] border-cyan-500 rounded-sm cursor-nesw-resize z-50 hover:bg-cyan-400 transition-colors shadow-xl" />
                <div onMouseDown={(e) => startInteraction(e, el.id, 'resize', el.box_2d, 'bl')} className="absolute -bottom-3 -left-3 w-6 h-6 bg-white border-[3px] border-cyan-500 rounded-sm cursor-nesw-resize z-50 hover:bg-cyan-400 transition-colors shadow-xl" />
                <div onMouseDown={(e) => startInteraction(e, el.id, 'resize', el.box_2d, 'br')} className="absolute -bottom-3 -right-3 w-6 h-6 bg-white border-[3px] border-cyan-500 rounded-sm cursor-nwse-resize z-50 hover:bg-cyan-400 transition-colors shadow-xl" />
                
                {/* Edge Handles */}
                <div onMouseDown={(e) => startInteraction(e, el.id, 'resize', el.box_2d, 't')} className="absolute -top-3 left-1/2 -translate-x-1/2 w-8 h-3 bg-white/80 border-[2px] border-cyan-500 rounded-full cursor-ns-resize z-50 hover:bg-cyan-400 transition-colors" />
                <div onMouseDown={(e) => startInteraction(e, el.id, 'resize', el.box_2d, 'b')} className="absolute -bottom-3 left-1/2 -translate-x-1/2 w-8 h-3 bg-white/80 border-[2px] border-cyan-500 rounded-full cursor-ns-resize z-50 hover:bg-cyan-400 transition-colors" />
                <div onMouseDown={(e) => startInteraction(e, el.id, 'resize', el.box_2d, 'l')} className="absolute top-1/2 -translate-y-1/2 -left-3 w-3 h-8 bg-white/80 border-[2px] border-cyan-500 rounded-full cursor-ew-resize z-50 hover:bg-cyan-400 transition-colors" />
                <div onMouseDown={(e) => startInteraction(e, el.id, 'resize', el.box_2d, 'r')} className="absolute top-1/2 -translate-y-1/2 -right-3 w-3 h-8 bg-white/80 border-[2px] border-cyan-500 rounded-full cursor-ew-resize z-50 hover:bg-cyan-400 transition-colors" />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};
