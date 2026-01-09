
import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisResult, UIElement } from "../types";

const ELEMENT_TYPE_DESC = "One of: Input_Field, Action_Button, Data_Display, Navigation_Element, Media_Container";

export async function analyzeUI(base64Image: string): Promise<AnalysisResult> {
  if (!base64Image || !base64Image.includes('base64')) {
    throw new Error("INVALID_FORMAT: The provided image data is invalid or missing.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const imageData = base64Image.split(',')[1] || base64Image;

  let response;
  try {
    response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/png',
              data: imageData,
            },
          },
          {
            text: `คุณคือ Interface Structural Analyzer ทำหน้าที่สแกนรูปภาพ UI และระบุ Interactive Elements ทั้งหมดที่เห็น

แยกแยะวัตถุตามประเภท: Input_Field, Action_Button, Data_Display, Navigation_Element, Media_Container

ส่งค่ากลับมาเป็น JSON ตาม Schema ที่กำหนด โดยพิกัด box_2d [ymin, xmin, ymax, xmax] ต้องเป็นค่า normalized ระหว่าง 0 ถึง 1000`,
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            elements: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: {
                    type: Type.STRING,
                    description: "A descriptive ID for the element based on context",
                  },
                  type: {
                    type: Type.STRING,
                    description: ELEMENT_TYPE_DESC,
                  },
                  box_2d: {
                    type: Type.ARRAY,
                    items: { type: Type.NUMBER },
                    description: "[ymin, xmin, ymax, xmax] normalized 0-1000",
                  },
                  purpose: {
                    type: Type.STRING,
                    description: "Short purpose of the element",
                  },
                },
                required: ["id", "type", "box_2d", "purpose"],
              },
            },
          },
          required: ["elements"],
        },
      },
    });
  } catch (err: any) {
    const message = err?.message || "";
    if (message.toLowerCase().includes('fetch') || message.toLowerCase().includes('network')) {
      throw new Error("NETWORK_ERROR: Connection failed. Please check your internet connection and try again.");
    }
    if (message.includes('429') || message.toLowerCase().includes('quota')) {
      throw new Error("LIMIT_ERROR: API rate limit exceeded. Please wait a moment before trying again.");
    }
    throw new Error(`API_ERROR: Analysis engine encountered an issue: ${message}`);
  }

  const text = response.text;
  if (!text) throw new Error("EMPTY_RESPONSE: No data returned.");

  try {
    const result = JSON.parse(text);
    return result as AnalysisResult;
  } catch (e) {
    throw new Error("PARSE_ERROR: Failed to parse structural data.");
  }
}

export async function autoGroupElements(base64Image: string, elements: UIElement[]): Promise<AnalysisResult> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const imageData = base64Image.split(',')[1] || base64Image;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/png',
              data: imageData,
            },
          },
          {
            text: `Analyze the provided UI elements and their positions. Group them into logical parent containers (groups) such as "Header", "Sidebar", "Main Feed", "Profile Card", etc.
            
            Current Elements:
            ${JSON.stringify(elements.map(e => ({ id: e.id, box: e.box_2d, type: e.type })), null, 2)}

            Return a JSON object containing:
            1. 'groups': an array of { id, name }
            2. 'elements': the original elements array but each element MUST now include a 'groupId' if it belongs to one.
            `,
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            groups: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  name: { type: Type.STRING },
                },
                required: ["id", "name"],
              },
            },
            elements: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  groupId: { type: Type.STRING },
                },
                required: ["id"],
              },
            },
          },
          required: ["groups", "elements"],
        },
      },
    });

    const text = response.text;
    if (!text) throw new Error("Grouping engine returned no data.");
    
    const groupingData = JSON.parse(text);
    
    // Merge grouping result back into original elements to preserve fields like 'purpose' and 'box_2d'
    const updatedElements = elements.map(original => {
      const match = groupingData.elements.find((g: any) => g.id === original.id);
      return {
        ...original,
        groupId: match?.groupId || original.groupId
      };
    });

    return {
      elements: updatedElements,
      groups: groupingData.groups
    };
  } catch (err: any) {
    throw new Error(`Grouping failed: ${err.message}`);
  }
}
