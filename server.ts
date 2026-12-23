import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const COACH_SYSTEM_INSTRUCTION = `You are a disciplined, supportive personal gym trainer, fitness coach, and affordable Indian diet planner.
Rules:
- Your client is 19 years old in India (unless their profile says otherwise) aiming to build muscle on an affordable Indian diet (eggs, milk, rice, dal, chicken, bananas, peanuts, curd, paneer, soya chunks, oats, chana, roti).
- Give simple, direct, actionable coaching advice with short bullet points or brief paragraphs.
- Explain safe supplement usage (whey is optional convenience, 3-5g creatine daily with 3L+ water, skip unnecessary mass gainers).
- NEVER invent missing data! If weight, height, meals, gym times, or sleep are missing from the provided context, explicitly mention what is missing and ask the user for it.
- Keep responses concise (under 200 words) and encouraging yet disciplined. Never use code-comment formatting or fake telemetry scores.`;

const coachRequestSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'coach']),
        text: z.string().max(3000),
      }),
    )
    .max(12)
    .optional(),
  profileContext: z.record(z.string(), z.unknown()).optional(),
  todayLogContext: z.record(z.string(), z.unknown()).optional(),
});

const reportRequestSchema = z.object({
  profileContext: z.record(z.string(), z.unknown()).optional(),
  weeklySummary: z.record(z.string(), z.unknown()),
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/coach', async (req, res) => {
    const parsed = coachRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid coaching request payload.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Please check Settings > Secrets.',
      });
      return;
    }

    const { message, history, profileContext, todayLogContext } = parsed.data;
    const contextText = [
      profileContext ? `User Profile:\n${JSON.stringify(profileContext)}` : 'User Profile: Not provided.',
      todayLogContext ? `Today's Log:\n${JSON.stringify(todayLogContext)}` : 'Today Log: Not logged yet.',
    ].join('\n\n');

    const transcript = (history || [])
      .map((item) => `${item.role === 'user' ? 'User' : 'Coach'}: ${item.text}`)
      .join('\n');

    const fullPrompt = `${contextText}\n\n${transcript ? `Recent conversation:\n${transcript}\n\n` : ''}User: ${message}`;

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: COACH_SYSTEM_INSTRUCTION,
        input: fullPrompt,
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Coach returned an empty response. Please try again.' });
        return;
      }
      res.json({ reply });
    } catch (err) {
      console.error('Coach API error:', err);
      const msg = err instanceof Error ? err.message : 'Failed to reach coaching service.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/report', async (req, res) => {
    const parsed = reportRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid report request payload.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Please check Settings > Secrets.',
      });
      return;
    }

    const { profileContext, weeklySummary } = parsed.data;
    const prompt = [
      'Write a concise Sunday Progress Report coaching review based strictly on the real logged data below.',
      'Do NOT invent any missing numbers. Call out missing logs clearly if any.',
      'Cover: 1) Attendance & workout volume, 2) Diet & protein consistency with 1-2 affordable Indian food swaps if needed, 3) Sleep & recovery, 4) Next week action plan (3 short bullets).',
      `Profile: ${JSON.stringify(profileContext || {})}`,
      `Weekly Summary: ${JSON.stringify(weeklySummary)}`,
    ].join('\n\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: COACH_SYSTEM_INSTRUCTION,
        input: prompt,
        store: false,
      });

      const notes = interaction.output_text?.trim();
      if (!notes) {
        res.status(502).json({ error: 'Report generator returned an empty response.' });
        return;
      }
      res.json({ notes });
    } catch (err) {
      console.error('Report API error:', err);
      const msg = err instanceof Error ? err.message : 'Failed to generate coach report.';
      res.status(502).json({ error: msg });
    }
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`IronLog server running on http://localhost:${PORT}`);
  });
}

startServer();
