
import { AnalysisResult } from "../types";

// A representative sample of a modern dashboard structural map
export const SAMPLE_RESULT: AnalysisResult = {
  groups: [
    { id: "sidebar-nav", name: "Sidebar Navigation" },
    { id: "top-header", name: "Global Header" },
    { id: "stats-grid", name: "Statistics Grid" }
  ],
  elements: [
    {
      id: "Brand_Logo",
      type: "Media_Container",
      box_2d: [20, 20, 80, 180],
      purpose: "Displays company identity",
      groupId: "sidebar-nav",
      isLocked: true
    },
    {
      id: "Search_Input",
      type: "Input_Field",
      box_2d: [15, 250, 65, 650],
      purpose: "Primary search bar for global queries",
      groupId: "top-header"
    },
    {
      id: "User_Profile_Trigger",
      type: "Action_Button",
      box_2d: [15, 850, 65, 980],
      purpose: "Opens user settings and logout menu",
      groupId: "top-header"
    },
    {
      id: "Total_Revenue_Card",
      type: "Data_Display",
      box_2d: [150, 50, 400, 320],
      purpose: "Shows current monthly revenue vs target",
      groupId: "stats-grid"
    },
    {
      id: "Active_Users_Card",
      type: "Data_Display",
      box_2d: [150, 350, 400, 620],
      purpose: "Real-time active sessions tracker",
      groupId: "stats-grid"
    },
    {
      id: "Refresh_Data_Btn",
      type: "Action_Button",
      box_2d: [110, 880, 140, 980],
      purpose: "Triggers manual data synchronization",
      groupId: "stats-grid"
    },
    {
      id: "Nav_Home",
      type: "Navigation_Element",
      box_2d: [120, 30, 160, 170],
      purpose: "Main dashboard landing page",
      groupId: "sidebar-nav"
    },
    {
      id: "Nav_Analytics",
      type: "Navigation_Element",
      box_2d: [180, 30, 220, 170],
      purpose: "Deep dive data insights page",
      groupId: "sidebar-nav"
    }
  ]
};

// Placeholder Base64 for a dark themed dashboard mock
export const SAMPLE_IMAGE_BASE64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="; 
