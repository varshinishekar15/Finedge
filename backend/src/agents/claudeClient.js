import Groq from "groq-sdk";

const client = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

export class ClaudeAgent {
  constructor(name, systemPrompt) {
    this.name = name;
    this.systemPrompt = systemPrompt;
    this.conversationHistory = [];
  }

  addMessage(role, content) {
    this.conversationHistory.push({ role, content });
  }

  async think(userMessage, options = {}) {
    try {
      this.addMessage("user", userMessage);

      const messages = [
        {
          role: "system",
          content: this.systemPrompt,
        },
        ...this.conversationHistory,
      ];

      const response = await client.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages,
        temperature: 0.2,
        max_tokens: options.maxTokens || 2000,
      });

      const assistantMessage =
        response.choices[0]?.message?.content || "";

      this.addMessage("assistant", assistantMessage);

      return {
        message: assistantMessage,
        stopReason: response.choices[0]?.finish_reason,
        usage: response.usage,
      };
    } catch (error) {
      console.error(`[${this.name}] Groq API Error:`, error);
      throw error;
    }
  }

  async multiTurnReasoning(steps, context = {}) {
    const results = [];

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];

      console.log(`[${this.name}] Step ${i + 1}: ${step.title}`);

      const response = await this.think(step.prompt);

      results.push({
        step: i + 1,
        title: step.title,
        response: response.message,
        timestamp: new Date().toISOString(),
      });
    }

    return results;
  }

  reset() {
    this.conversationHistory = [];
  }

  getHistory() {
    return this.conversationHistory;
  }
}

export default ClaudeAgent;
