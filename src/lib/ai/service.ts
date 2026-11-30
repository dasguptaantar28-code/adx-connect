export type AIProvider = 'openai' | 'gemini' | 'anthropic';

export interface AIConfigStatus {
  configured: boolean;
  provider: AIProvider | null;
  model: string | null;
}

export interface AIRequestOptions {
  task:
    | 'assistant'
    | 'post_ideas'
    | 'caption'
    | 'hashtags'
    | 'rewrite'
    | 'summarize'
    | 'discover'
    | 'moderation_triage';
  prompt: string;
  context?: string;
}

export interface AIResponseResult {
  configured: boolean;
  provider: AIProvider | null;
  content: string | null;
  error?: string;
}

const SYSTEM_PROMPTS: Record<AIRequestOptions['task'], string> = {
  assistant:
    'You are ADX AI, the helpful assistant inside ADX Connect. Be concise, accurate, creative, and safe.',
  post_ideas:
    'Generate 4 engaging, original social post ideas tailored to the user topic. Keep them concise and ready to edit.',
  caption:
    'Write 3 distinct, natural social media captions for the user topic (one concise, one storytelling, one question-based).',
  hashtags:
    'Suggest 8 relevant, clean hashtags (starting with #) for the provided post text. Return them clearly.',
  rewrite:
    'Rewrite the provided post text to improve clarity, flow, and engagement while preserving the author voice.',
  summarize:
    'Summarize the provided post or thread into 2-3 clear bullet points highlighting the key takeaways.',
  discover:
    'Suggest relevant community topics, creator niches, and search keywords based on the user interests.',
  moderation_triage:
    'Assess the reported content for potential policy risk (low, normal, high, critical) and provide a brief human-review summary. Never auto-ban; humans decide.',
};

export function getAIConfigStatus(): AIConfigStatus {
  const rawProvider = process.env.AI_PROVIDER?.trim().toLowerCase();
  const apiKey = process.env.AI_API_KEY?.trim();
  const model = process.env.AI_MODEL?.trim() || null;

  if (!apiKey || !rawProvider) {
    return { configured: false, provider: null, model: null };
  }

  if (rawProvider === 'openai' || rawProvider === 'gemini' || rawProvider === 'anthropic') {
    return { configured: true, provider: rawProvider, model };
  }

  return { configured: false, provider: null, model: null };
}

export async function runAITask(options: AIRequestOptions): Promise<AIResponseResult> {
  const status = getAIConfigStatus();
  if (!status.configured || !status.provider) {
    return {
      configured: false,
      provider: null,
      content: null,
      error:
        'AI provider is not configured on this server. Set AI_PROVIDER and AI_API_KEY in server environment variables to enable live AI responses.',
    };
  }

  const apiKey = process.env.AI_API_KEY!.trim();
  const systemPrompt = SYSTEM_PROMPTS[options.task];
  const userMessage = options.context
    ? `${options.prompt}\n\nContext:\n${options.context}`
    : options.prompt;

  try {
    if (status.provider === 'openai') {
      const model = status.model || 'gpt-4o-mini';
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage },
          ],
          temperature: 0.7,
          max_tokens: 600,
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        return { configured: true, provider: 'openai', content: null, error: `OpenAI error (${res.status}): ${errText.slice(0, 200)}` };
      }
      const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      return {
        configured: true,
        provider: 'openai',
        content: data.choices?.[0]?.message?.content?.trim() ?? null,
      };
    }

    if (status.provider === 'gemini') {
      const model = status.model || 'gemini-2.0-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userMessage }] }],
          generationConfig: { maxOutputTokens: 600, temperature: 0.7 },
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        return { configured: true, provider: 'gemini', content: null, error: `Gemini error (${res.status}): ${errText.slice(0, 200)}` };
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      return {
        configured: true,
        provider: 'gemini',
        content: data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? null,
      };
    }

    // anthropic
    const model = status.model || 'claude-3-5-haiku-latest';
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 600,
        system: systemPrompt,
        messages: [{ role: 'user', content: userMessage }],
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      return { configured: true, provider: 'anthropic', content: null, error: `Anthropic error (${res.status}): ${errText.slice(0, 200)}` };
    }
    const data = (await res.json()) as { content?: Array<{ text?: string }> };
    return {
      configured: true,
      provider: 'anthropic',
      content: data.content?.[0]?.text?.trim() ?? null,
    };
  } catch (error) {
    return {
      configured: true,
      provider: status.provider,
      content: null,
      error: error instanceof Error ? error.message : 'AI request failed',
    };
  }
}
