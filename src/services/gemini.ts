import { GoogleGenAI } from "@google/genai";

const MODELS = ['gemini-3-flash-preview', 'gemini-3.1-pro-preview', 'gemini-2.5-flash-preview'];

export async function callGeminiAI(prompt: string, apiKey: string, modelIndex = 0): Promise<string | null> {
  if (!apiKey) {
    throw new Error('Vui lòng cấu hình API Key trong phần cài đặt.');
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const modelName = MODELS[modelIndex] || MODELS[0];
    
    const response = await ai.models.generateContent({
      model: modelName,
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        temperature: 0.7,
      }
    });

    return response.text || '';
  } catch (error: any) {
    console.error(`Error with model ${MODELS[modelIndex]}:`, error);
    
    // Fallback logic
    if (modelIndex < MODELS.length - 1) {
      console.log(`Falling back to ${MODELS[modelIndex + 1]}...`);
      return callGeminiAI(prompt, apiKey, modelIndex + 1);
    }
    
    if (error.message?.includes('429')) {
      throw new Error('Giới hạn yêu cầu (Rate limit). Vui lòng thử lại sau giây lát.');
    }
    
    throw error;
  }
}

export const PROMPTS = {
  CONVERT_LESSON: (content: string) => `
    Hãy đóng vai một chuyên gia giáo dục Việt Nam. 
    Chuyển đổi giáo án sau đây sang cấu trúc Công văn 5512.
    Nội dung gốc: ${content}
    
    Yêu cầu:
    1. Chia rõ các mục: Mục tiêu (Kiến thức, Năng lực, Phẩm chất), Thiết bị dạy học, Tiến trình dạy học (4 hoạt động: Xác định vấn đề, Hình thành kiến thức, Luyện tập, Vận dụng).
    2. Đề xuất ít nhất 2 công cụ số (như Kahoot, Quizizz, Padlet, Canva) phù hợp.
    3. Đề xuất các hoạt động tương tác sinh động.
    Trả về định dạng Markdown.
  `,
  GENERATE_QUESTIONS: (topic: string) => `
    Tạo 5 câu hỏi trắc nghiệm về chủ đề: ${topic}.
    Trả về định dạng JSON array: [{"content": "...", "options": ["A", "B", "C", "D"], "correctAnswer": "...", "explanation": "..."}]
  `
};
