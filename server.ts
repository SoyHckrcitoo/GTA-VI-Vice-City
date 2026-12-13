import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const app = express();
app.use(express.json());

const PORT = Number(process.env.PORT) || 3000;

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms),
    ),
  ]);
}

// Genie 4 session endpoint for interactive AI world generation
app.post('/api/genie/session', async (_req, res) => {
  try {
    const ai = getAiClient();
    if (!ai) {
      res.status(400).json({
        error: 'Genie 4 requires an active paid Gemini API key in Secrets.',
      });
      return;
    }

    const interaction = await withTimeout(
      ai.interactions.create({
        model: 'models/genie-4',
        api_version: 'v1beta',
      }),
      8000,
      'Genie 4 session creation',
    );
    const tokenResp = await withTimeout(
      ai.interactions.authTokens.create(interaction.id, { api_version: 'v1beta' }),
      8000,
      'Genie 4 token minting',
    );

    res.json({
      interactionId: interaction.id,
      authToken: tokenResp.auth_token,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create Genie 4 session';
    console.error('Genie 4 session error:', message);
    res.status(500).json({ error: message });
  }
});

// Dynamic AI Mission & Director endpoint
app.post('/api/director/mission', async (req, res) => {
  try {
    const ai = getAiClient();
    if (!ai) {
      res.status(400).json({ error: 'Gemini API key is not configured.' });
      return;
    }

    const { player, location, wantedLevel } = req.body ?? {};
    const response = await withTimeout(
      ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: `Generate a GTA-style dynamic mission brief for character ${player?.name || 'Lucia'} currently at ${location || 'Vice Beach'} with wanted level ${wantedLevel || 0}. Return JSON with title, description, reward, targetLocation, and objective.`,
        system_instruction: 'You are the Game Director for GTA VI Vice Paradise. Output strict JSON only.',
      }),
      8000,
      'Mission generation',
    );
    res.json({ text: response.output_text });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to generate mission';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production' || process.env.VITEST;

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
