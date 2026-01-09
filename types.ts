
export type UIElementType = 'Input_Field' | 'Action_Button' | 'Data_Display' | 'Navigation_Element' | 'Media_Container';

export interface UIElement {
  id: string;
  type: UIElementType;
  box_2d: [number, number, number, number]; // [ymin, xmin, ymax, xmax] (0-1000)
  purpose: string;
  groupId?: string; // Optional reference to a group
  isLocked?: boolean; // Prevent accidental changes or deletion
}

export interface UIGroup {
  id: string;
  name: string;
}

export interface AnalysisResult {
  elements: UIElement[];
  groups?: UIGroup[];
}

export interface AppState {
  image: string | null;
  isAnalyzing: boolean;
  result: AnalysisResult | null;
  error: string | null;
  history: {
    past: AnalysisResult[];
    future: AnalysisResult[];
  };
}
