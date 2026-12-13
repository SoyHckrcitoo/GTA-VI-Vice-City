import React, { useEffect, useRef, useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import { sound } from '../game/audio';
import { X, Sparkles, Play, Square, AlertCircle } from 'lucide-react';

interface GeniePortalModalProps {
  onClose: () => void;
}

export const GeniePortalModal: React.FC<GeniePortalModalProps> = ({ onClose }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [prompt, setPrompt] = useState(
    'First-person view driving a sleek sports car along palm-lined Ocean Drive at sunset with realistic traffic and ocean breeze.',
  );
  const [status, setStatus] = useState<'idle' | 'connecting' | 'streaming' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const sessionRef = useRef<any>(null);
  const keyCleanupRef = useRef<(() => void) | null>(null);

  const stopWorld = async () => {
    if (keyCleanupRef.current) {
      keyCleanupRef.current();
      keyCleanupRef.current = null;
    }
    if (sessionRef.current) {
      try {
        await sessionRef.current.complete();
      } catch {
        sessionRef.current.detach?.();
      }
      sessionRef.current = null;
    }
    setStatus('idle');
  };

  const startWorld = async () => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 10000);

    try {
      setStatus('connecting');
      setErrorMessage(null);

      const res = await fetch('/api/genie/session', {
        method: 'POST',
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to initialize Genie 4 session.');
      }

      const { interactionId, authToken } = data;
      const clientAi = new GoogleGenAI({
        apiKey: authToken,
        apiVersion: 'v1beta',
      });

      const session = await clientAi.interactions.connect(interactionId, {
        transport: 'webrtc',
      });
      sessionRef.current = session;

      if (videoRef.current) {
        session.transport.setVideoElement(videoRef.current);
      }

      (async () => {
        try {
          for await (const event of session.receive()) {
            if (event.event_type === 'error') {
              setErrorMessage(event.error?.message ?? 'Genie 4 session error.');
              setStatus('error');
            } else if (event.event_type === 'interaction.completed') {
              setStatus('idle');
            }
          }
        } catch (err: unknown) {
          setErrorMessage(err instanceof Error ? err.message : String(err));
          setStatus('error');
        }
      })();

      await session.send({
        event_type: 'world_setup',
        world_prompt: { text: prompt },
      });

      setStatus('streaming');

      const keyMap: Record<string, 'key_w' | 'key_a' | 'key_s' | 'key_d' | 'arrow_up' | 'arrow_down' | 'arrow_left' | 'arrow_right'> = {
        KeyW: 'key_w',
        KeyS: 'key_s',
        KeyA: 'key_a',
        KeyD: 'key_d',
        ArrowUp: 'arrow_up',
        ArrowDown: 'arrow_down',
        ArrowLeft: 'arrow_left',
        ArrowRight: 'arrow_right',
      };

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.repeat) return;
        const mapped = keyMap[e.code];
        if (mapped) {
          session.send({ event_type: 'user_action', action: 'key_down', input: mapped });
        }
      };

      const handleKeyUp = (e: KeyboardEvent) => {
        const mapped = keyMap[e.code];
        if (mapped) {
          session.send({ event_type: 'user_action', action: 'key_up', input: mapped });
        }
      };

      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('keyup', handleKeyUp);
      keyCleanupRef.current = () => {
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
      };
    } catch (err: unknown) {
      window.clearTimeout(timeoutId);
      const msg =
        err instanceof DOMException && err.name === 'AbortError'
          ? 'Genie 4 connection timed out. Paid Gemini API key is required for Genie 4.'
          : err instanceof Error
            ? err.message
            : 'Failed to start Genie 4 World.';
      setErrorMessage(msg);
      setStatus('error');
    }
  };

  useEffect(() => {
    return () => {
      if (keyCleanupRef.current) keyCleanupRef.current();
      if (sessionRef.current) {
        try {
          sessionRef.current.complete();
        } catch {
          sessionRef.current.detach?.();
        }
      }
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-4xl bg-[#0b101f] border border-pink-500/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-[#101629] border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Sparkles className="w-5 h-5 text-pink-400" />
            <div>
              <h3 className="font-display text-base font-bold text-white">Genie 4 AI World Simulator</h3>
              <p className="text-xs font-mono-hud text-slate-400">INTERACTIVE 720P 24FPS WEBRTC STREAM</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Genie 4 simulator"
            onClick={() => {
              sound.playClick();
              stopWorld();
              onClose();
            }}
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="relative w-full aspect-video bg-[#070a14] rounded-xl overflow-hidden border border-white/10 flex items-center justify-center">
            <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
            {status !== 'streaming' && (
              <div className="absolute inset-0 bg-[#080c18]/90 flex flex-col items-center justify-center p-6 text-center">
                <Sparkles className="w-10 h-10 text-pink-400 mb-3" />
                <h4 className="font-display text-xl font-bold text-white mb-2">
                  Real-Time AI World Generation
                </h4>
                <p className="text-slate-300 text-sm max-w-md mb-5">
                  Launch a live generative Vice Paradise driving world using Genie 4 and steer with WASD.
                </p>
                {status === 'connecting' && (
                  <div className="text-cyan-300 font-mono-hud text-sm">
                    Connecting to Genie 4 WebRTC session...
                  </div>
                )}
                {status === 'error' && (
                  <div className="flex items-center gap-2 text-rose-300 text-xs font-mono-hud bg-rose-950/60 px-4 py-3 rounded-xl border border-rose-500/40 max-w-lg">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                    <span>{errorMessage}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={status === 'streaming' || status === 'connecting'}
              aria-label="World prompt"
              className="flex-1 bg-[#070a14] border border-white/15 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-pink-500 disabled:opacity-50"
            />
            {status === 'streaming' ? (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  stopWorld();
                }}
                className="px-6 py-3 bg-rose-600 hover:bg-rose-500 rounded-xl font-semibold text-sm text-white flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>Stop Simulation</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={status === 'connecting'}
                onClick={() => {
                  sound.playClick();
                  startWorld();
                }}
                className="px-6 py-3 bg-pink-600 hover:bg-pink-500 disabled:opacity-60 rounded-xl font-semibold text-sm text-white flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{status === 'connecting' ? 'Connecting...' : 'Start Simulation'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
