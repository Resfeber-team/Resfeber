"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** 같은 문장은 다시 받지 않도록 탭 메모리에 오디오 URL을 기억한다 */
const urls = new Map<string, Promise<string>>();
let current: HTMLAudioElement | null = null;

function loadAudio(text: string, lang: string) {
  const key = `${lang}:${text}`;
  let p = urls.get(key);
  if (!p) {
    p = fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, lang }) })
      .then(async (res) => {
        if (!res.ok) throw new Error("tts");
        return URL.createObjectURL(await res.blob());
      })
      .catch((e) => {
        urls.delete(key);
        throw e;
      });
    urls.set(key, p);
  }
  return p;
}

function speakNative(text: string, lang: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const s = new SpeechSynthesisUtterance(text);
  if (lang) s.lang = lang;
  window.speechSynthesis.speak(s);
  return true;
}

/**
 * 발음 듣기. 서버 TTS(COPA 게이트웨이)로 자연스러운 음성을 재생하고,
 * 실패하면 브라우저 기본 음성으로 대신 읽는다.
 * playing: 지금 재생(또는 불러오는) 중인 문장 키
 */
export function useSpeak() {
  const [playing, setPlaying] = useState<string | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const token = useRef(0);

  const stop = useCallback(() => {
    token.current++;
    current?.pause();
    current = null;
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    setPlaying(null);
    setLoading(null);
  }, []);
  useEffect(() => stop, [stop]);

  const speak = useCallback(async (text: string, lang: string): Promise<boolean> => {
    const key = `${lang}:${text}`;
    stop();
    const mine = ++token.current;
    setLoading(key);
    try {
      const url = await loadAudio(text, lang);
      if (mine !== token.current) return true;
      const audio = new Audio(url);
      current = audio;
      audio.onended = () => { if (mine === token.current) setPlaying(null); };
      audio.onerror = () => { if (mine === token.current) setPlaying(null); };
      setLoading(null);
      setPlaying(key);
      await audio.play();
      return true;
    } catch {
      if (mine !== token.current) return true;
      setLoading(null);
      // 서버 음성을 못 쓰면 기기 음성으로라도 읽어 준다
      return speakNative(text, lang);
    }
  }, [stop]);

  return { speak, stop, playing, loading };
}
