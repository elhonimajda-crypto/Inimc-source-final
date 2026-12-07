import { useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Camera, Check, ImagePlus, Keyboard, Mic, RotateCcw, Send, Square, X } from "lucide-react";
import { useMonitoring } from "./store";
import { askAssistant } from "@/lib/assistant/assistant.functions";
import {
  buildSnapshot,
  proposalToEvent,
  voiceLocale,
  type AskResult,
  type EventProposal,
} from "@/lib/assistant/shared";
import { categoryArabic, severityArabic } from "@/lib/monitoring";
import { findPlace } from "@/lib/assistant/places";

type Phase = "idle" | "listening" | "thinking" | "speaking";
interface Line {
  id: number;
  role: "user" | "bot" | "note";
  text: string;
  image?: string | undefined;
}
interface Turn {
  role: "user" | "assistant";
  content: string;
}

// Minimal typing for the browser speech recognition API.
interface Recognizer {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((e: {
        resultIndex: number;
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
      }) => void)
    | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
}
function recognizerClass(): (new () => Recognizer) | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as {
    SpeechRecognition?: new () => Recognizer;
    webkitSpeechRecognition?: new () => Recognizer;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

const errorText: Record<Exclude<AskResult, { ok: true }>["error"], [string, string]> = {
  not_enabled: [
    "The AI connection isn't enabled for this project yet. Enable Lovable AI, then try again.",
    "اتصال الذكاء الاصطناعي غير مفعّل لهذا المشروع بعد. فعّل Lovable AI ثم أعد المحاولة.",
  ],
  credits: [
    "The workspace has run out of AI credits.",
    "نفد رصيد الذكاء الاصطناعي في مساحة العمل.",
  ],
  rate_limited: ["Too many requests. Wait a moment.", "طلبات كثيرة، انتظر قليلاً."],
  failed: ["Something went wrong. Try again.", "حدث خطأ، حاول مرة أخرى."],
};

export function VoiceAssistant() {
  const store = useMonitoring();
  const { t, language } = store;
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const [open, setOpen] = useState(false);
  const [phase, setPhaseState] = useState<Phase>("idle");
  const [live, setLive] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [interim, setInterim] = useState("");
  const [proposal, setProposal] = useState<EventProposal | null>(null);
  const [camera, setCamera] = useState(false);
  const [attachment, setAttachment] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");

  const storeRef = useRef(store);
  storeRef.current = store;
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  const phaseRef = useRef<Phase>("idle");
  const liveRef = useRef(false);
  const history = useRef<Turn[]>([]);
  const recog = useRef<Recognizer | null>(null);
  const pendingFinal = useRef("");
  const sendTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const speakQueue = useRef<string[]>([]);
  const speaking = useRef(false);
  const spokenText = useRef("");
  const requestId = useRef(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const attachmentRef = useRef<string | null>(null);
  attachmentRef.current = attachment;
  const lineId = useRef(0);

  const isAr = language === "ar";
  const tr = (pair: [string, string]) => (isAr ? pair[1] : pair[0]);

  function setPhase(p: Phase) {
    phaseRef.current = p;
    setPhaseState(p);
  }
  function addLine(role: Line["role"], text: string, image?: string) {
    setLines((prev) => [...prev, { id: ++lineId.current, role, text, image }]);
  }
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [lines, interim, proposal]);

  // ---------- speaking ----------
  function detectLang(s: string) {
    return /[؀-ۿ]/.test(s) ? "ar" : "en";
  }
  function pickVoice(code: string) {
    const voices = window.speechSynthesis
      .getVoices()
      .filter((v) => v.lang?.toLowerCase().startsWith(code));
    const rank = (v: SpeechSynthesisVoice) =>
      /premium|enhanced|natural|neural/i.test(v.name)
        ? 0
        : /google|siri|maged|tarik|laila|majed|hoda|naayf|samantha/i.test(v.name)
          ? 1
          : 2;
    return voices.sort((a, b) => rank(a) - rank(b))[0];
  }
  function nextSpeech() {
    const s = speakQueue.current.shift();
    if (!s) {
      speaking.current = false;
      spokenText.current = "";
      if (phaseRef.current === "speaking") setPhase(liveRef.current ? "listening" : "idle");
      return;
    }
    speaking.current = true;
    spokenText.current += " " + s;
    setPhase("speaking");
    const u = new SpeechSynthesisUtterance(s);
    const code = detectLang(s);
    u.lang = code === "ar" ? "ar-SA" : "en-US";
    const v = pickVoice(code);
    if (v) u.voice = v;
    u.onend = u.onerror = () => nextSpeech();
    window.speechSynthesis.speak(u);
  }
  function speak(reply: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const parts = reply.match(/[^.!?؟…\n]+[.!?؟…\n]*/g) ?? [reply];
    speakQueue.current.push(...parts.map((p) => p.trim()).filter(Boolean));
    if (!speaking.current) nextSpeech();
  }
  function stopSpeaking() {
    speakQueue.current = [];
    speaking.current = false;
    spokenText.current = "";
    if (typeof window !== "undefined" && "speechSynthesis" in window)
      window.speechSynthesis.cancel();
  }
  function isEcho(heard: string) {
    if (!spokenText.current) return false;
    const norm = (s: string) =>
      s
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, "")
        .split(/\s+/)
        .filter(Boolean);
    const said = new Set(norm(spokenText.current));
    const words = norm(heard);
    if (words.length < 2) return true;
    return words.filter((w) => said.has(w)).length / words.length > 0.6;
  }

  // ---------- listening ----------
  function startRecognition() {
    const SR = recognizerClass();
    if (!SR || recog.current) return;
    const r = new SR();
    r.lang = voiceLocale(storeRef.current.language);
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let partial = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (!res) continue;
        if (res.isFinal) pendingFinal.current += res[0].transcript + " ";
        else partial += res[0].transcript;
      }
      const heard = (pendingFinal.current + partial).trim();
      if (speaking.current) {
        if (isEcho(heard)) {
          pendingFinal.current = "";
          return;
        }
        stopSpeaking(); // the person talked over the assistant
        setPhase("listening");
      }
      setInterim(heard);
      clearTimeout(sendTimer.current);
      if (pendingFinal.current.trim())
        sendTimer.current = setTimeout(() => {
          const said = pendingFinal.current.trim();
          pendingFinal.current = "";
          setInterim("");
          if (said) void ask(said);
        }, 700);
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        addLine("note", t("Microphone access was refused.", "تم رفض الوصول إلى الميكروفون."));
        stopConversation();
      }
    };
    r.onend = () => {
      recog.current = null;
      if (liveRef.current) setTimeout(() => liveRef.current && startRecognition(), 250);
    };
    try {
      r.start();
      recog.current = r;
    } catch {
      recog.current = null;
    }
  }
  function startConversation() {
    if (!recognizerClass()) {
      addLine(
        "note",
        t(
          "Voice needs Chrome, Edge or Safari. You can type instead.",
          "الصوت يحتاج Chrome أو Edge أو Safari. يمكنك الكتابة.",
        ),
      );
      setTyping(true);
      return;
    }
    liveRef.current = true;
    setLive(true);
    setPhase("listening");
    startRecognition();
  }
  function stopConversation() {
    liveRef.current = false;
    setLive(false);
    recog.current?.abort();
    recog.current = null;
    clearTimeout(sendTimer.current);
    pendingFinal.current = "";
    setInterim("");
    stopSpeaking();
    if (phaseRef.current !== "thinking") setPhase("idle");
  }
  // Restart listening in the new language when the dashboard language changes.
  useEffect(() => {
    if (liveRef.current) {
      recog.current?.abort();
      recog.current = null;
    }
  }, [language]);

  // ---------- seeing ----------
  async function toggleCamera() {
    if (camera) return stopCamera();
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 } },
      });
      setCamera(true);
    } catch {
      addLine("note", t("Camera access was refused.", "تم رفض الوصول إلى الكاميرا."));
    }
  }
  function stopCamera() {
    stream.current?.getTracks().forEach((tr) => tr.stop());
    stream.current = null;
    setCamera(false);
  }
  function grabFrame(): string | null {
    const v = videoRef.current;
    if (!stream.current || !v || !v.videoWidth) return null;
    const k = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(v.videoWidth * k);
    c.height = Math.round(v.videoHeight * k);
    c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.75);
  }
  function readFile(file: File) {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      const url = c.toDataURL("image/jpeg", 0.8);
      if (liveRef.current || typing) setAttachment(url);
      else void ask("", url); // react to the photo right away
    };
    img.src = URL.createObjectURL(file);
  }
  useEffect(() => {
    if (camera && videoRef.current) videoRef.current.srcObject = stream.current;
  }, [camera]);
  useEffect(() => () => stopCamera(), []);

  // ---------- asking ----------
  async function ask(message: string, photo?: string) {
    const image = photo ?? attachmentRef.current ?? grabFrame() ?? undefined;
    if (!message.trim() && !image) return;
    setAttachment(null);
    stopSpeaking();
    const id = ++requestId.current;
    addLine("user", message, image);
    setPhase("thinking");
    const s = storeRef.current;
    let result: AskResult;
    try {
      result = await askAssistant({
        data: {
          language: s.language,
          page: pathRef.current,
          snapshot: buildSnapshot(s),
          history: history.current.slice(-12),
          message,
          image: image ? image.split(",")[1] : undefined,
        },
      });
    } catch (error) {
      console.error("[assistant]", error);
      result = { ok: false, error: "failed" };
    }
    if (id !== requestId.current) return; // a newer question replaced this one
    if (!result.ok) {
      addLine("note", tr(errorText[result.error]));
      setPhase(liveRef.current ? "listening" : "idle");
      return;
    }
    const userTurn =
      (message || (s.language === "ar" ? "(صورة)" : "(photo)")) +
      (image ? " [photo attached]" : "");
    history.current.push(
      { role: "user", content: userTurn },
      { role: "assistant", content: result.reply },
    );
    addLine("bot", result.reply);
    if (result.proposal) setProposal(result.proposal);
    setPhase(liveRef.current ? "listening" : "idle");
    speak(result.reply);
  }

  function acceptProposal() {
    if (!proposal) return;
    const event = proposalToEvent(proposal);
    store.setEvents((prev) => [...prev, event]);
    store.addAudit({
      agent: "Voice assistant",
      eventId: event.id,
      action:
        "Field report proposed from a photo; added by a team member for agent analysis. Unverified.",
      status: "success",
    });
    addLine(
      "note",
      t(
        `Added ${event.id}. The six agents are analysing it now.`,
        `أُضيف ${event.id}. الوكلاء الستة يحللونه الآن.`,
      ),
    );
    history.current.push(
      { role: "user", content: `[The proposal was added to the dashboard as ${event.id}]` },
      { role: "assistant", content: "Noted." },
    );
    setProposal(null);
  }

  function close() {
    setOpen(false);
    stopConversation();
    stopCamera();
  }
  function reset() {
    requestId.current++;
    stopSpeaking();
    history.current = [];
    setLines([]);
    setProposal(null);
    setPhase(liveRef.current ? "listening" : "idle");
  }

  const status: Record<Phase, string> = {
    idle: t("Tap the mic to talk", "اضغط الميكروفون للتحدث"),
    listening: t("Listening…", "أستمع…"),
    thinking: t("Thinking…", "أفكر…"),
    speaking: t("Speaking…", "أتحدث…"),
  };
  const place = proposal ? findPlace(proposal.location) : undefined;

  return (
    <div className={`va ${open ? "va-open" : ""} va-${phase} ${live ? "va-live" : ""}`}>
      <button
        type="button"
        className="va-launch"
        aria-label={t("Open voice assistant", "افتح المساعد الصوتي")}
        onClick={() => {
          setOpen(true);
          if (!lines.length)
            addLine(
              "bot",
              t(
                "Hello. Ask me about the situation, or show me a photo.",
                "أهلاً. اسألني عن الوضع، أو أرني صورة.",
              ),
            );
          startConversation();
        }}
      >
        <Orb />
      </button>
      <section
        className="va-card"
        role="dialog"
        aria-label={t("Voice assistant", "المساعد الصوتي")}
      >
        <header className="va-head">
          <div className="va-title">
            <strong>{t("LNIMC Voice", "مساعد الرصد")}</strong>
            <span>{status[phase]}</span>
          </div>
          <button
            type="button"
            className="va-icon"
            onClick={reset}
            title={t("New conversation", "محادثة جديدة")}
          >
            <RotateCcw size={14} />
          </button>
          <button type="button" className="va-icon" onClick={close} title={t("Close", "إغلاق")}>
            <X size={15} />
          </button>
        </header>
        <button
          type="button"
          className={`va-big ${camera ? "va-small" : ""}`}
          onClick={() => (speaking.current ? stopSpeaking() : !live && startConversation())}
          aria-label={t("Stop speaking", "أوقف الكلام")}
        >
          <Orb />
        </button>
        {camera && (
          <div className="va-video">
            <video ref={videoRef} autoPlay playsInline muted />
            <span>
              <i /> {t("Camera on: I see what you show me", "الكاميرا تعمل: أرى ما تعرضه")}
            </span>
          </div>
        )}
        <div className="va-log" ref={logRef} aria-live="polite">
          {lines.map((l) => (
            <div key={l.id} className={`va-msg va-${l.role}`} dir="auto">
              {l.image && <img src={l.image} alt="" />}
              {l.text}
            </div>
          ))}
          {interim && (
            <div className="va-msg va-user va-interim" dir="auto">
              {interim}
            </div>
          )}
          {proposal && (
            <div className="va-proposal">
              <div className="va-ptitle">{t("Proposed event", "حدث مقترح")}</div>
              <div dir="auto">
                <b>{isAr ? proposal.titleAr : proposal.title}</b>
              </div>
              <div className="va-pmeta">
                {isAr ? categoryArabic[proposal.category] : proposal.category} ·{" "}
                {isAr ? severityArabic[proposal.severity] : proposal.severity} ·{" "}
                {isAr ? place?.ar : place?.name}
              </div>
              <p dir="auto">{isAr ? proposal.detailAr : proposal.detail}</p>
              <div className="va-pactions">
                <button type="button" className="va-add" onClick={acceptProposal}>
                  <Check size={14} /> {t("Add to dashboard", "أضف إلى اللوحة")}
                </button>
                <button type="button" className="va-dismiss" onClick={() => setProposal(null)}>
                  {t("Dismiss", "تجاهل")}
                </button>
              </div>
            </div>
          )}
        </div>
        {attachment && (
          <div className="va-attach">
            <img src={attachment} alt="" />
            <span>
              {t("Photo attached — now ask your question", "الصورة مرفقة، اطرح سؤالك الآن")}
            </span>
            <button
              type="button"
              className="va-icon"
              onClick={() => setAttachment(null)}
              aria-label={t("Remove photo", "أزل الصورة")}
            >
              <X size={13} />
            </button>
          </div>
        )}
        {typing && (
          <form
            className="va-typer"
            onSubmit={(e) => {
              e.preventDefault();
              const v = text.trim();
              setText("");
              if (v || attachment) void ask(v);
            }}
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("Type a message…", "اكتب رسالة…")}
              dir="auto"
              autoFocus
            />
            <button type="submit" aria-label={t("Send", "إرسال")}>
              <Send size={15} />
            </button>
          </form>
        )}
        <div className="va-bar">
          <button
            type="button"
            className={`va-tool ${camera ? "va-on" : ""}`}
            onClick={() => void toggleCamera()}
            title={t("Camera", "الكاميرا")}
          >
            <Camera size={19} />
          </button>
          <button
            type="button"
            className="va-tool"
            onClick={() => fileRef.current?.click()}
            title={t("Photo", "صورة")}
          >
            <ImagePlus size={19} />
          </button>
          <button
            type="button"
            className="va-mic"
            onClick={() => (live ? stopConversation() : startConversation())}
            aria-label={live ? t("Stop listening", "أوقف الاستماع") : t("Talk", "تحدث")}
          >
            {live ? <Square size={22} fill="currentColor" /> : <Mic size={26} />}
          </button>
          <button
            type="button"
            className={`va-tool ${typing ? "va-on" : ""}`}
            onClick={() => setTyping(!typing)}
            title={t("Keyboard", "لوحة المفاتيح")}
          >
            <Keyboard size={19} />
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) readFile(f);
          }}
        />
      </section>
    </div>
  );
}

function Orb() {
  return (
    <span className="va-orb" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <b />
    </span>
  );
}
