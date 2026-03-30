import { GoogleGenAI } from "@google/genai";

export const MODELS = [
  { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash (Nhanh)' },
  { id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro (Thông minh)' },
  { id: 'gemini-2.5-flash-preview', name: 'Gemini 2.5 Flash' }
];

export async function callGeminiAI(prompt: string, modelIndex = 0): Promise<string | null> {
  const apiKey = localStorage.getItem('gemini_api_key');
  if (!apiKey) return null;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const modelName = MODELS[modelIndex]?.id || MODELS[0].id;
    
    const response = await ai.models.generateContent({
      model: modelName,
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        temperature: 0.7,
        maxOutputTokens: 4096,
      }
    });

    return response.text || '';
  } catch (error: any) {
    console.error(`Error with model ${MODELS[modelIndex]?.id}:`, error);
    
    // Fallback logic
    if (modelIndex < MODELS.length - 1) {
      console.log(`Falling back to ${MODELS[modelIndex + 1].id}...`);
      return callGeminiAI(prompt, modelIndex + 1);
    }
    
    throw error;
  }
}
