import { useState, useEffect } from "react";

const TAGS = ["恋愛", "日常", "仕事", "お金", "家", "旅行", "自分", "その他"];

const TAG_COLORS = {
  "恋愛": "#e88fa0",
  "日常": "#c9a96e",
  "仕事": "#8ab4c9",
  "お金": "#a0c98a",
  "家": "#c9a06e",
  "旅行": "#a08ac9",
  "自分": "#c9c08a",
  "その他": "#8a9ac9",
};

const RENA_PROMPT = "Japanese woman, mid-20s, long wavy light brown hair with blonde highlights, soft facial features, dark eyes, fair skin, feminine style, warm smile";
const GUK_PROMPT = "Korean man, mid-20s, dark medium-length wavy hair, defined facial features, straight nose with nostril piercing, deep-set dark eyes, light skin, athletic build, casual style";

const selectStyle = {
  background: "rgba(42,31,20,0.04)",
  border: "1px solid rgba(42,31,20,0.12)",
  borderRadius: 10,
  padding: "11px 10px",
  color: "#2a1f14",
  fontSize: 14,
  fontFamily: "'Shippori Mincho', serif",
  flex: 1,
  appearance: "none",
  WebkitAppearance: "none",
  cursor: "pointer",
};

function DatePicker({ value, onChange }) {
  const [y, m, d] = (value || "2026-01-01").split("-");
  const year = parseInt(y), month = parseInt(m), day = parseInt(d);
  const years = Array.from({ length: 10 }, (_, i) => 2025 + i);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const update = (newY, newM, newD) => {
    const maxD = new Date(newY, newM, 0).getDate();
    const safeD = Math.min(newD, maxD);
    onChange(`${newY}-${String(newM).padStart(2, "0")}-${String(safeD).padStart(2, "0")}`);
  };
  return (
    <div style={{ display: "flex", gap: 8 }}>
      <select value={year} onChange={e => update(parseInt(e.target.value), month, day)} style={selectStyle}>
        {years.map(y => <option key={y} value={y}>{y}年</option>)}
      </select>
      <select value={month} onChange={e => update(year, parseInt(e.target.value), day)} style={selectStyle}>
        {months.map(m => <option key={m} value={m}>{m}月</option>)}
      </select>
      <select value={day} onChange={e => update(year, month, parseInt(e.target.value))} style={selectStyle}>
        {days.map(d => <option key={d} value={d}>{d}日</option>)}
      </select>
    </div>
  );
}

export default function VisionStory() {
  const [scenes, setScenes] = useState(() => {
    try { return JSON.parse(localStorage.getItem("visionstory-scenes") || "[]"); } catch { return []; }
  });
  const [view, setView] = useState("story");
  const [form, setForm] = useState({ text: "", tag: TAGS[0], date: new Date().toISOString().slice(0, 10) });
  const [added, setAdded] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [generatingId, setGeneratingId] = useState(null);
  const [images, setImages] = useState(() => {
    try { return JSON.parse(localStorage.getItem("visionstory-images") || "{}"); } catch { return {}; }
  });
  const [importText, setImportText] = useState("");
  const [importMsg, setImportMsg] = useState("");

  useEffect(() => {
    try { localStorage.setItem("visionstory-scenes", JSON.stringify(scenes)); } catch {}
  }, [scenes]);

  useEffect(() => {
    try {
      const promptsOnly = Object.fromEntries(
        Object.entries(images).map(([id, v]) => [id, { prompt: v.prompt, status: "ready" }])
      );
      localStorage.setItem("visionstory-images", JSON.stringify(promptsOnly));
    } catch {}
  }, [images]);

  const generateImage = async (scene) => {
    setGeneratingId(scene.id);
    const hasCouple = scene.tag === "恋愛" || scene.text.includes("彼") || scene.text.includes("2人") || scene.text.includes("一緒");
    const charactersPrompt = hasCouple
      ? `couple, woman (${RENA_PROMPT}) and man (${GUK_PROMPT})`
      : `woman (${RENA_PROMPT})`;
    const prompt = `Cinematic scene, ${charactersPrompt}, ${scene.text}, soft natural lighting, film photography, warm tones, intimate, high quality`;
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 300,
          messages: [{ role: "user", content: `Optimize this into a vivid image generation prompt for Playground AI. Return ONLY the prompt, no explanation.\n\n${prompt}` }]
        })
      });
      const data = await response.json();
      const optimized = data.content?.[0]?.text || prompt;
      setImages(prev => ({ ...prev, [scene.id]: { prompt: optimized, status: "ready" } }));
    } catch {
      setImages(prev => ({ ...prev, [scene.id]: { prompt, status: "ready" } }));
    }
    setGeneratingId(null);
  };

  const addScene = () => {
    if (!form.text.trim()) return;
    const scene = { id: Date.now(), text: form.text, tag: form.tag, date: form.date, createdAt: Date.now() };
    setScenes(prev => [...prev, scene].sort((a, b) => a.date.localeCompare(b.date)));
    setForm({ text: "", tag: TAGS[0], date: new Date().toISOString().slice(0, 10) });
    setAdded(true);
    setTimeout(() => { setAdded(false); setView("story"); }, 900);
  };

  const deleteScene = (id) => setScenes(prev => prev.filter(s => s.id !== id));

  const openEdit = (scene) => {
    setEditingId(scene.id);
    setForm({ text: scene.text, tag: scene.tag, date: scene.date });
    setView("edit");
  };

  const saveEdit = () => {
    if (!form.text.trim()) return;
    setScenes(prev =>
      prev.map(s => s.id === editingId ? { ...s, text: form.text, tag: form.tag, date: form.date } : s)
        .sort((a, b) => a.date.localeCompare(b.date))
    );
    setEditingId(null);
    setAdded(true);
    setTimeout(() => { setAdded(false); setView("story"); }, 900);
  };

  const grouped = scenes.reduce((acc, scene) => {
    const key = scene.date.slice(0, 7);
    if (!acc[key]) acc[key] = [];
    acc[key].push(scene);
    return acc;
  }, {});

  const months = Object.keys(grouped).sort();
  const formatMonth = (ym) => { const [y, m] = ym.split("-"); return `${y}年 ${parseInt(m)}月`; };

  return (
    <div style={{ minHeight: "100vh", background: "#f5f0e8", fontFamily: "'Shippori Mincho', 'Hiragino Mincho ProN', serif", color: "#2a1f14", position: "relative" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        textarea:focus, input:focus, select:focus { outline: none; }
        textarea::placeholder { color: rgba(42,31,20,0.3); }
      `}</style>

      <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0, backgroundImage: `repeating-linear-gradient(0deg, transparent, transparent 27px, rgba(42,31,20,0.04) 27px, rgba(42,31,20,0.04) 28px)` }} />

      <div style={{ position: "sticky", top: 0, zIndex: 10, background: "rgba(245,240,232,0.92)", backdropFilter: "blur(8px)", borderBottom: "1px solid rgba(42,31,20,0.08)", padding: "18px 20px 14px", display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontSize: 10, letterSpacing: "0.3em", color: "rgba(42,31,20,0.4)", marginBottom: 4 }}>VISION STORY</div>
          <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: "0.05em", color: "#2a1f14" }}>理想の物語</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ fontSize: 11, color: "rgba(42,31,20,0.35)", letterSpacing: "0.05em" }}>{scenes.length} シーン</div>
          <button onClick={() => { setImportText(""); setImportMsg(""); setView("settings"); }} style={{ background: "rgba(42,31,20,0.08)", border: "1px solid rgba(42,31,20,0.12)", borderRadius: 8, padding: "5px 10px", color: "rgba(42,31,20,0.5)", fontSize: 11, cursor: "pointer", fontFamily: "inherit", letterSpacing: "0.05em" }}>💾 保存/復元</button>
        </div>
      </div>

      {view === "story" && (
        <div style={{ padding: "28px 0 120px", position: "relative", zIndex: 1 }}>
          {scenes.length === 0 ? (
            <div style={{ textAlign: "center", padding: "80px 20px", color: "rgba(42,31,20,0.3)" }}>
              <div style={{ fontSize: 32, marginBottom: 16, opacity: 0.4 }}>📖</div>
              <div style={{ fontSize: 13, lineHeight: 2.2, letterSpacing: "0.05em" }}>あなたの物語はまだ始まっていない<br />最初のシーンを書いてみよう</div>
            </div>
          ) : (
            months.map((month, mi) => (
              <div key={month}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "24px 20px 14px" }}>
                  <div style={{ fontSize: 11, letterSpacing: "0.2em", color: "rgba(42,31,20,0.4)", whiteSpace: "nowrap", fontWeight: 500 }}>{formatMonth(month)}</div>
                  <div style={{ flex: 1, height: 1, background: "rgba(42,31,20,0.1)" }} />
                </div>
                {grouped[month].map((scene, si) => (
                  <div key={scene.id} style={{ padding: "0 20px", position: "relative" }}>
                    <div style={{ position: "absolute", left: 34, top: 0, bottom: 0, width: 1, background: si === grouped[month].length - 1 && mi === months.length - 1 ? "linear-gradient(to bottom, rgba(42,31,20,0.12) 0%, transparent 100%)" : "rgba(42,31,20,0.1)" }} />
                    <div style={{ display: "flex", gap: 14, paddingBottom: 20 }}>
                      <div style={{ width: 28, height: 28, flexShrink: 0, borderRadius: "50%", background: TAG_COLORS[scene.tag] || "#c9a96e", opacity: 0.85, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, color: "#fff", fontWeight: 700, marginTop: 2, position: "relative", zIndex: 1, boxShadow: `0 2px 8px ${TAG_COLORS[scene.tag]}44` }}>
                        {scene.tag.slice(0, 1)}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                          <span style={{ fontSize: 10, letterSpacing: "0.1em", color: TAG_COLORS[scene.tag] || "#c9a96e", fontWeight: 600 }}>{scene.tag}</span>
                          <span style={{ fontSize: 10, color: "rgba(42,31,20,0.3)" }}>{scene.date.slice(5).replace("-", "/")}</span>
                        </div>
                        <div style={{ fontSize: 15, lineHeight: 1.9, color: "#2a1f14", letterSpacing: "0.03em", paddingRight: 40, position: "relative" }}>
                          {scene.text}
                          <div style={{ position: "absolute", top: 0, right: 0, display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }}>
                            <button onClick={() => openEdit(scene)} style={{ background: "none", border: "none", color: "rgba(42,31,20,0.25)", cursor: "pointer", fontSize: 12, padding: 0, lineHeight: 1, fontFamily: "inherit" }}>編集</button>
                            <button onClick={() => deleteScene(scene.id)} style={{ background: "none", border: "none", color: "rgba(42,31,20,0.18)", cursor: "pointer", fontSize: 15, padding: 0, lineHeight: 1 }}>×</button>
                          </div>
                        </div>
                        <div style={{ marginTop: 10 }}>
                          {!images[scene.id] && (
                            <button onClick={() => generateImage(scene)} disabled={generatingId === scene.id} style={{ background: "none", border: `1px solid ${TAG_COLORS[scene.tag]}55`, borderRadius: 8, padding: "5px 12px", color: TAG_COLORS[scene.tag] || "#c9a96e", fontSize: 11, cursor: "pointer", fontFamily: "inherit", letterSpacing: "0.05em", opacity: generatingId === scene.id ? 0.5 : 1 }}>
                              {generatingId === scene.id ? "🎨 生成中…" : "🎨 画像を生成"}
                            </button>
                          )}
                          {(images[scene.id]?.status === "ready" || images[scene.id]?.status === "prompt_only") && (
                            <div style={{ background: "rgba(42,31,20,0.04)", border: "1px solid rgba(42,31,20,0.1)", borderRadius: 10, padding: 12, marginTop: 4 }}>
                              <div style={{ fontSize: 9, letterSpacing: "0.2em", color: "rgba(42,31,20,0.35)", marginBottom: 6 }}>IMAGE PROMPT</div>
                              <div style={{ fontSize: 11, color: "rgba(42,31,20,0.6)", lineHeight: 1.7, marginBottom: 10 }}>{images[scene.id].prompt}</div>
                              <div style={{ display: "flex", gap: 8 }}>
                                <button onClick={() => navigator.clipboard?.writeText(images[scene.id].prompt)} style={{ background: "#2a1f14", border: "none", borderRadius: 7, padding: "6px 14px", color: "#f5f0e8", fontSize: 11, cursor: "pointer", fontFamily: "inherit" }}>コピー</button>
                                <button onClick={() => setImages(prev => { const n = {...prev}; delete n[scene.id]; return n; })} style={{ background: "none", border: "1px solid rgba(42,31,20,0.15)", borderRadius: 7, padding: "6px 12px", color: "rgba(42,31,20,0.35)", fontSize: 11, cursor: "pointer", fontFamily: "inherit" }}>再生成</button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      )}

      {view === "settings" && (
        <div style={{ position: "fixed", inset: 0, background: "#f5f0e8", zIndex: 20, padding: "40px 20px 60px", overflowY: "auto" }}>
          <div style={{ fontSize: 10, letterSpacing: "0.3em", color: "rgba(42,31,20,0.4)", marginBottom: 4 }}>SETTINGS</div>
          <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 28, color: "#2a1f14" }}>保存 / 復元</div>
          <div style={{ marginBottom: 32 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#2a1f14", marginBottom: 6 }}>データをバックアップ</div>
            <div style={{ fontSize: 12, color: "rgba(42,31,20,0.45)", lineHeight: 1.8, marginBottom: 12 }}>シーンのデータをコピーして、メモアプリ等に保存しておこう。</div>
            <button onClick={() => { navigator.clipboard?.writeText(JSON.stringify(scenes, null, 2)); setImportMsg("✓ コピーした！"); }} style={{ width: "100%", background: "#2a1f14", border: "none", borderRadius: 12, padding: "14px", color: "#f5f0e8", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>📋 データをコピー ({scenes.length}シーン)</button>
          </div>
          <div style={{ marginBottom: 32 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#2a1f14", marginBottom: 6 }}>データを復元</div>
            <div style={{ fontSize: 12, color: "rgba(42,31,20,0.45)", lineHeight: 1.8, marginBottom: 12 }}>バックアップしたデータを貼り付けて復元。</div>
            <textarea value={importText} onChange={e => setImportText(e.target.value)} placeholder='[{"id":...}] の形式で貼り付け' rows={5} style={{ width: "100%", background: "rgba(42,31,20,0.04)", border: "1px solid rgba(42,31,20,0.12)", borderRadius: 10, padding: "12px 14px", color: "#2a1f14", fontSize: 12, fontFamily: "inherit", marginBottom: 10, resize: "none", lineHeight: 1.5 }} />
            {importMsg && <div style={{ fontSize: 11, color: importMsg.startsWith("✓") ? "rgba(42,31,20,0.5)" : "#e88fa0", marginBottom: 10 }}>{importMsg}</div>}
            <button onClick={() => { try { const p = JSON.parse(importText); if (!Array.isArray(p)) throw new Error(); setScenes(p.sort((a,b) => a.date.localeCompare(b.date))); setImportText(""); setImportMsg("✓ " + p.length + "シーン復元した！"); setTimeout(() => setView("story"), 800); } catch { setImportMsg("✗ 復元失敗"); } }} style={{ width: "100%", background: "rgba(42,31,20,0.08)", border: "1px solid rgba(42,31,20,0.15)", borderRadius: 12, padding: "13px", color: "#2a1f14", fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>復元する</button>
          </div>
          <button onClick={() => setView("story")} style={{ width: "100%", background: "transparent", border: "1px solid rgba(42,31,20,0.15)", borderRadius: 12, padding: "13px", color: "rgba(42,31,20,0.4)", fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>閉じる</button>
        </div>
      )}

      {view === "edit" && (
        <div style={{ position: "fixed", inset: 0, background: "#f5f0e8", zIndex: 20, padding: "40px 20px 60px", overflowY: "auto" }}>
          <div style={{ fontSize: 10, letterSpacing: "0.3em", color: "rgba(42,31,20,0.4)", marginBottom: 4 }}>EDIT SCENE</div>
          <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 32, color: "#2a1f14" }}>シーンを編集</div>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 10, letterSpacing: "0.2em", color: "rgba(42,31,20,0.4)", marginBottom: 10 }}>タグ</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {TAGS.map(t => <button key={t} onClick={() => setForm(f => ({ ...f, tag: t }))} style={{ padding: "6px 14px", borderRadius: 20, border: form.tag === t ? "none" : "1px solid rgba(42,31,20,0.15)", background: form.tag === t ? TAG_COLORS[t] : "transparent", color: form.tag === t ? "#fff" : "rgba(42,31,20,0.5)", fontSize: 12, cursor: "pointer", fontFamily: "inherit", fontWeight: form.tag === t ? 600 : 400 }}>{t}</button>)}
            </div>
          </div>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 10, letterSpacing: "0.2em", color: "rgba(42,31,20,0.4)", marginBottom: 8 }}>シーンの日付</div>
            <DatePicker value={form.date} onChange={date => setForm(f => ({ ...f, date }))} />
          </div>
          <div style={{ marginBottom: 28 }}>
            <div style={{ fontSize: 10, letterSpacing: "0.2em", color: "rgba(42,31,20,0.4)", marginBottom: 8 }}>シーン</div>
            <textarea value={form.text} onChange={e => setForm(f => ({ ...f, text: e.target.value }))} rows={5} style={{ width: "100%", background: "rgba(42,31,20,0.04)", border: "1px solid rgba(42,31,20,0.12)", borderRadius: 10, padding: "14px", color: "#2a1f14", fontSize: 15, lineHeight: 1.8, fontFamily: "inherit", resize: "none" }} />
          </div>
          <button onClick={saveEdit} style={{ width: "100%", background: added ? "#a0c98a" : "#2a1f14", border: "none", borderRadius: 12, padding: "15px", color: "#f5f0e8", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", marginBottom: 12 }}>{added ? "✓ 保存した" : "保存する"}</button>
          <button onClick={() => { setForm({ text: "", tag: TAGS[0], date: new Date().toISOString().slice(0, 10) }); setView("story"); }} style={{ width: "100%", background: "transparent", border: "1px solid rgba(42,31,20,0.15)", borderRadius: 12, padding: "13px", color: "rgba(42,31,20,0.4)", fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>キャンセル</button>
        </div>
      )}

      {view === "add" && (
        <div style={{ position: "fixed", inset: 0, background: "#f5f0e8", zIndex: 20, padding: "40px 20px 60px", overflowY: "auto" }}>
          <div style={{ fontSize: 10, letterSpacing: "0.3em", color: "rgba(42,31,20,0.4)", marginBottom: 4 }}>NEW SCENE</div>
          <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 32, color: "#2a1f14" }}>シーンを書く</div>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 10, letterSpacing: "0.2em", color: "rgba(42,31,20,0.4)", marginBottom: 10 }}>タグ</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {TAGS.map(t => <button key={t} onClick={() => setForm(f => ({ ...f, tag: t }))} style={{ padding: "6px 14px", borderRadius: 20, border: form.tag === t ? "none" : "1px solid rgba(42,31,20,0.15)", background: form.tag === t ? TAG_COLORS[t] : "transparent", color: form.tag === t ? "#fff" : "rgba(42,31,20,0.5)", fontSize: 12, cursor: "pointer", fontFamily: "inherit", fontWeight: form.tag === t ? 600 : 400 }}>{t}</button>)}
            </div>
          </div>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 10, letterSpacing: "0.2em", color: "rgba(42,31,20,0.4)", marginBottom: 8 }}>シーンの日付（いつの場面？）</div>
            <DatePicker value={form.date} onChange={date => setForm(f => ({ ...f, date }))} />
          </div>
          <div style={{ marginBottom: 28 }}>
            <div style={{ fontSize: 10, letterSpacing: "0.2em", color: "rgba(42,31,20,0.4)", marginBottom: 8 }}>シーン</div>
            <textarea value={form.text} onChange={e => setForm(f => ({ ...f, text: e.target.value }))} placeholder="朝起きたら隣に彼がいた。珈琲の香りがした。" rows={5} style={{ width: "100%", background: "rgba(42,31,20,0.04)", border: "1px solid rgba(42,31,20,0.12)", borderRadius: 10, padding: "14px", color: "#2a1f14", fontSize: 15, lineHeight: 1.8, fontFamily: "inherit", resize: "none" }} />
          </div>
          <button onClick={addScene} style={{ width: "100%", background: added ? "#a0c98a" : "#2a1f14", border: "none", borderRadius: 12, padding: "15px", color: "#f5f0e8", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", marginBottom: 12 }}>{added ? "✓ 追加した" : "物語に追加する"}</button>
          <button onClick={() => setView("story")} style={{ width: "100%", background: "transparent", border: "1px solid rgba(42,31,20,0.15)", borderRadius: 12, padding: "13px", color: "rgba(42,31,20,0.4)", fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>キャンセル</button>
        </div>
      )}

      {view === "story" && (
        <button onClick={() => { setForm({ text: "", tag: TAGS[0], date: new Date().toISOString().slice(0, 10) }); setView("add"); }} style={{ position: "fixed", bottom: 28, right: 24, width: 56, height: 56, borderRadius: "50%", background: "#2a1f14", border: "none", color: "#f5f0e8", fontSize: 24, cursor: "pointer", boxShadow: "0 4px 20px rgba(42,31,20,0.25)", zIndex: 10, display: "flex", alignItems: "center", justifyContent: "center" }}>＋</button>
      )}
    </div>
  );
}
