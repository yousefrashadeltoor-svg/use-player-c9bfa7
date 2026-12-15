import fs from "node:fs";
import path from "node:path";

/**
 * Builds ONE self-contained `USE PLAYER.html` (also copied to `index.html` for GitHub Pages).
 * The reference templates from the Media-player-parts repository are embedded INSIDE the file:
 *  - Music Player Templates (single-file Vite build)
 *  - 30 Video player templates (Vidlux 8 + CineFrame 12 + Frame 10)
 * Everything runs offline from file:// with IndexedDB storage. No CDN, no server.
 */

const root = process.cwd();
const tplRoot = path.join(root, "public", "templates");

const readText = (p) => (fs.existsSync(p) ? fs.readFileSync(p, "utf-8") : "");

// Strip references to large demo media (not embeddable); the user's own media is injected at runtime.
const sanitizeTemplate = (html) =>
  html.replace(/(src\s*=\s*["'])[^"']*(demo-cliffs\.(mp4|jpg))(["'])/gi, "$1$4");

const music = sanitizeTemplate(readText(path.join(tplRoot, "music", "index.html")));

const VIDEO = [];
const addDir = (dir, family, prefix, skip = []) => {
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir).sort()) {
    if (!f.endsWith(".html") || skip.includes(f)) continue;
    const base = f.replace(/\.html$/, "");
    const name = base.replace(/^(frame|vidlux)-/, "").replace(/-player$/, "").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    VIDEO.push({ id: `${prefix}-${base}`, family, name, html: sanitizeTemplate(readText(path.join(dir, f))) });
  }
};
addDir(path.join(tplRoot, "video", "vidlux"), "Vidlux", "vidlux");
addDir(path.join(tplRoot, "video", "cineframe"), "CineFrame", "cineframe", ["index.html"]);
addDir(path.join(tplRoot, "video", "frame"), "Frame", "frame");

const payload = JSON.stringify({ music, video: VIDEO }).replace(/<\//g, "<\\/");

const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<meta name="theme-color" content="#0ea5e9" />
<title>USE PLAYER — Developed by Joseph MR</title>
<style>
  :root { --bg:#09090d; --surface:rgba(255,255,255,.05); --border:rgba(255,255,255,.12); --text:#f8fafc; --muted:rgba(248,250,252,.58); --primary:#38bdf8; --secondary:#6366f1; --radius:18px; }
  [data-theme="cinema"] { --bg:#060503; --primary:#f59e0b; --secondary:#b45309; --border:rgba(245,158,11,.28); }
  [data-theme="glass"] { --bg:#090d1b; --primary:#22d3ee; --secondary:#a855f7; --surface:rgba(255,255,255,.09); }
  [data-theme="studio"] { --bg:#081210; --primary:#10b981; --secondary:#06b6d4; --border:rgba(16,185,129,.3); }
  [data-theme="light"] { --bg:#eef2f7; --surface:rgba(255,255,255,.88); --border:rgba(15,23,42,.14); --text:#0f172a; --muted:rgba(15,23,42,.6); --primary:#2563eb; }
  * { box-sizing:border-box; margin:0; padding:0; }
  body { font-family: system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif; background:radial-gradient(ellipse at top right,color-mix(in srgb,var(--primary) 18%,transparent),var(--bg) 62%); color:var(--text); min-height:100vh; }
  header { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 20px; border-bottom:1px solid var(--border); background:rgba(0,0,0,.25); backdrop-filter:blur(18px); position:sticky; top:0; z-index:40; }
  .brand { display:flex; align-items:center; gap:10px; } .logo { width:38px; height:38px; border-radius:12px; background:linear-gradient(135deg,var(--primary),var(--secondary)); display:flex; align-items:center; justify-content:center; font-weight:900; color:#fff; }
  .badge { font-size:10px; padding:3px 9px; border-radius:99px; border:1px solid var(--border); background:var(--surface); color:var(--primary); font-weight:700; }
  main { max-width:1280px; margin:0 auto; padding:20px 16px 130px; }
  .panel { background:var(--surface); border:1px solid var(--border); border-radius:var(--radius); padding:18px; backdrop-filter:blur(14px); }
  .grid { display:grid; gap:14px; } .g2 { grid-template-columns:repeat(auto-fit,minmax(260px,1fr)); } .g3 { grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); } .g4 { grid-template-columns:repeat(auto-fit,minmax(140px,1fr)); }
  button, .btn { cursor:pointer; border:1px solid var(--border); background:var(--surface); color:var(--text); padding:8px 14px; border-radius:12px; font-size:12px; font-weight:600; transition:.18s; }
  button:hover { border-color:var(--primary); transform:translateY(-1px); } button.primary { background:linear-gradient(135deg,var(--primary),var(--secondary)); border:none; color:#fff; }
  input,select { border:1px solid var(--border); background:rgba(0,0,0,.28); color:var(--text); border-radius:12px; padding:8px 12px; font-size:13px; outline:none; width:100%; }
  .dock { position:fixed; inset-inline:10px; bottom:10px; z-index:60; max-width:1000px; margin:0 auto; display:flex; align-items:center; justify-content:center; gap:6px; padding:8px 10px; border-radius:20px; border:1px solid var(--border); background:rgba(12,14,20,.93); backdrop-filter:blur(24px); box-shadow:0 18px 48px rgba(0,0,0,.65); flex-wrap:wrap; }
  [data-theme="light"] .dock { background:rgba(255,255,255,.94); }
  .dock button { padding:7px 11px; font-size:11px; } .dock button.active { background:var(--primary); color:#fff; border-color:transparent; }
  .tab { display:none; } .tab.active { display:block; animation:fade .3s ease; }
  @keyframes fade { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:none; } }
  .drawer-btn { display:flex; align-items:center; gap:8px; }
  .side { position:fixed; top:0; bottom:0; inset-inline-start:0; width:290px; max-width:86vw; background:rgba(12,14,20,.97); border-inline-end:1px solid var(--border); transform:translateX(-105%); transition:transform .38s cubic-bezier(.22,1,.36,1); z-index:90; padding:18px; overflow-y:auto; backdrop-filter:blur(20px); }
  .side.open { transform:none; } .scrim { position:fixed; inset:0; background:rgba(0,0,0,.5); opacity:0; pointer-events:none; transition:opacity .3s; z-index:85; } .scrim.open { opacity:1; pointer-events:auto; }
  .side nav button { width:100%; text-align:start; margin-bottom:6px; display:flex; align-items:center; gap:10px; }
  .vinyl { width:180px; height:180px; border-radius:50%; border:6px solid #18181b; object-fit:cover; } .vinyl.spin { animation:spin 9s linear infinite; } @keyframes spin { to { transform:rotate(360deg); } }
  .stage { position:relative; background:#000; border-radius:18px; overflow:hidden; touch-action:none; border:1px solid var(--border); }
  .osd { position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); background:rgba(0,0,0,.78); color:#fff; padding:10px 18px; border-radius:14px; font-weight:700; display:none; pointer-events:none; }
  .tplcard { border-radius:16px; overflow:hidden; border:1px solid var(--border); background:#000; } .tplcard.active { outline:2px solid var(--primary); }
  .tplwrap { position:relative; aspect-ratio:16/9; overflow:hidden; } .tplwrap iframe { position:absolute; left:0; top:0; width:200%; height:200%; transform:scale(.5); transform-origin:0 0; border:0; pointer-events:none; }
  .chat { max-height:340px; overflow-y:auto; display:flex; flex-direction:column; gap:8px; padding:10px; border-radius:14px; background:rgba(0,0,0,.22); }
  .msg { padding:9px 13px; border-radius:14px; max-width:85%; font-size:13px; line-height:1.55; } .msg.user { align-self:flex-start; background:linear-gradient(135deg,var(--primary),var(--secondary)); color:#fff; } .msg.ai { align-self:flex-end; background:var(--surface); border:1px solid var(--border); }
  .row { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:8px 10px; border:1px solid var(--border); border-radius:12px; background:rgba(0,0,0,.25); font-size:12px; margin-top:6px; }
  .danger { border-color:rgba(244,63,94,.45); } .danger h3 { color:#fda4af; }
</style>
</head>
<body data-theme="classic">
<header>
  <div class="brand"><div class="logo">U</div><div><div style="font-weight:900;font-size:15px;">USE PLAYER</div><div style="font-size:11px;color:var(--muted);">Developed by Joseph MR · Offline HTML</div></div></div>
  <div style="display:flex;gap:8px;align-items:center;">
    <span class="badge">OFFLINE · ZERO CDN</span>
    <button class="primary" onclick="openSide()">☰ القائمة</button>
    <label class="btn primary" style="display:inline-flex;align-items:center;cursor:pointer;">+ استيراد<input id="fileInput" type="file" multiple style="display:none" /></label>
  </div>
</header>

<div id="scrim" class="scrim" onclick="closeSide()"></div>
<aside id="side" class="side">
  <div style="font-weight:900;margin-bottom:12px;">كل الصفحات</div>
  <nav>
    <button onclick="go('library',this)">📚 المكتبة</button>
    <button onclick="go('music',this)">🎵 مشغل الموسيقى</button>
    <button onclick="go('video',this)">🎬 مشغل الفيديو</button>
    <button onclick="go('playlists',this)">📋 قوائم التشغيل</button>
    <button onclick="go('studio',this)">🎨 الفلاتر والتصدير</button>
    <button onclick="go('templates',this)">🧩 القوالب المرجعية</button>
    <button onclick="go('ai',this)">❄ Polar AI المحلي</button>
    <button onclick="go('settings',this)">⚙ الإعدادات</button>
    <button onclick="go('danger',this)">⚠ الإعدادات الخطرة</button>
    <button onclick="go('about',this)">ℹ حول التطبيق</button>
  </nav>
</aside>

<main>
  <section id="tab-library" class="tab active">
    <div class="panel" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
      <div><h2>مكتبتك المحلية</h2><p style="font-size:12px;color:var(--muted);margin-top:4px;">تُحفظ الملفات داخل IndexedDB وتعمل دون اتصال.</p></div>
      <div id="libStats" class="badge">0 ملف</div>
    </div>
    <div id="libraryGrid" class="grid g3"></div>
  </section>

  <section id="tab-music" class="tab">
    <div class="panel" style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:16px;padding:28px 18px;">
      <img id="coverImg" class="vinyl" src="" alt="" onerror="this.style.display='none'" />
      <div><h2 id="trackTitle">اختر مقطعًا صوتيًا</h2><p id="trackArtist" style="font-size:12px;color:var(--muted);margin-top:4px;">USE PLAYER Hi-Fi</p></div>
      <audio id="audioEl" controls style="width:100%;max-width:520px;"></audio>
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
        <button onclick="prevTrack()">⏮</button><button class="primary" onclick="toggleAudio()">⏯ تشغيل / إيقاف</button><button onclick="nextTrack()">⏭</button>
        <button onclick="toggleRepeat()" id="repeatBtn">🔁 تكرار: إيقاف</button>
      </div>
    </div>
  </section>

  <section id="tab-video" class="tab">
    <div class="stage" id="videoStage">
      <div id="tplHost" style="display:none;width:100%;aspect-ratio:16/9;"></div>
      <video id="videoEl" controls playsinline style="width:100%;max-height:66vh;display:block;background:#000;"></video>
      <div id="videoOsd" class="osd"></div>
    </div>
    <div class="panel" style="margin-top:12px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;align-items:center;">
      <div style="font-size:12px;color:var(--muted);" id="tplStatus">القالب الحالي: الأصلي · نقر مزدوج متتالي على الجانبين ±10s</div>
      <label style="font-size:12px;display:flex;align-items:center;gap:8px;">صوت الفيديو المستقل <input type="range" id="vidVol" min="0" max="1" step="0.05" value="0.9" style="width:140px" /></label>
    </div>
  </section>

  <section id="tab-playlists" class="tab">
    <div class="panel" style="margin-bottom:14px;display:flex;gap:8px;flex-wrap:wrap;"><input id="plName" placeholder="اسم قائمة التشغيل..." style="flex:1;min-width:180px;" /><button class="primary" onclick="createPlaylist()">+ إنشاء</button></div>
    <div id="playlistsGrid" class="grid g2"></div>
  </section>

  <section id="tab-studio" class="tab">
    <div class="panel" style="display:flex;flex-direction:column;gap:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;"><h2>الفلاتر والتصدير</h2><button class="primary" onclick="exportFilteredImage()">⬇ تصدير الصورة المعدلة</button></div>
      <div style="background:#000;border-radius:16px;padding:12px;text-align:center;"><img id="studioImg" src="" style="max-height:320px;max-width:100%;border-radius:12px;" /></div>
      <div id="filterGrid" class="grid g4"></div>
    </div>
  </section>

  <section id="tab-templates" class="tab">
    <div class="panel" style="margin-bottom:14px;"><h2>القوالب المرجعية</h2><p style="font-size:12px;color:var(--muted);margin-top:4px;">كل قالب يظهر بشكله الحقيقي. اضغط «تطبيق» لاستخدامه في مشغل الفيديو أو الموسيقى.</p></div>
    <h3 style="margin:8px 0;">قالب مشغل الموسيقى</h3>
    <div class="tplcard" id="musicTplCard" style="margin-bottom:18px;">
      <iframe id="musicTplFrame" loading="lazy" style="width:100%;height:520px;border:0;background:#000;"></iframe>
      <div style="display:flex;justify-content:space-between;align-items:center;padding:10px;"><strong style="font-size:13px;">Music Player Templates (المرجعي)</strong><button class="primary" onclick="applyMusicTpl()">تطبيق</button></div>
    </div>
    <h3 style="margin:8px 0;">قوالب مشغل الفيديو (30)</h3>
    <div id="videoTplGrid" class="grid g3"></div>
  </section>

  <section id="tab-ai" class="tab">
    <div class="panel" style="display:flex;flex-direction:column;gap:12px;">
      <div style="display:flex;justify-content:space-between;align-items:center;"><div><h2>Polar AI المحلي</h2><p style="font-size:11px;color:var(--muted);">يعمل بالكامل داخل المتصفح بدون إنترنت</p></div><button id="thinkBtn" onclick="toggleThinking()">🧠 Thinking: إيقاف</button></div>
      <div id="chatBox" class="chat"></div>
      <form onsubmit="sendAi(event)" style="display:flex;gap:8px;"><input id="aiInput" placeholder="شغل أي أغنية / غيّر الثيم لسينما / اشرح الخطأ 104203" /><button type="submit" class="primary">إرسال</button></form>
    </div>
  </section>

  <section id="tab-settings" class="tab">
    <div class="grid g2">
      <div class="panel"><h3 style="margin-bottom:10px;">الثيمات</h3>
        <div class="grid g2">
          <button onclick="setTheme('classic')">الأصلي (USE OS)</button><button onclick="setTheme('cinema')">سينما ذهبية</button>
          <button onclick="setTheme('glass')">زجاج المستقبل</button><button onclick="setTheme('studio')">استوديو الصوت</button>
          <button onclick="setTheme('light')">الأبيض الناعم</button>
        </div>
      </div>
      <div class="panel"><h3 style="margin-bottom:10px;">المحتوى حسب النوع</h3><div id="typeStats" style="font-size:12px;color:var(--muted);line-height:1.9;"></div></div>
    </div>
  </section>

  <section id="tab-danger" class="tab">
    <div class="panel danger" style="margin-bottom:14px;">
      <h3>الإعدادات الخطرة — تصفح وحذف كل البيانات المخزنة</h3>
      <p style="font-size:12px;color:var(--muted);margin-top:4px;">حذف ملف من هنا يحذفه من IndexedDB ومن المكتبة معًا (لا توجد بيانات يتيمة).</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;"><button onclick="renderDanger()">🔄 تحديث</button><button onclick="clearLocalStorage()">مسح localStorage</button><button onclick="clearCookies()">مسح الكوكيز</button><button onclick="wipeAll()" style="border-color:#f43f5e;color:#fda4af;">مسح كل البيانات</button></div>
    </div>
    <div class="panel" style="margin-bottom:14px;"><h3>قواعد IndexedDB</h3><div id="idbList"></div></div>
    <div class="panel"><h3>ملفات IndexedDB</h3><div id="dangerFiles"></div></div>
    <div class="panel" style="margin-top:14px;"><h3>localStorage</h3><div id="lsList"></div></div>
    <div class="panel" style="margin-top:14px;"><h3>الكوكيز</h3><div id="cookieList"></div></div>
  </section>

  <section id="tab-about" class="tab">
    <div class="panel" style="text-align:center;padding:30px;">
      <div class="logo" style="margin:0 auto 12px;width:64px;height:64px;font-size:26px;">U</div>
      <h2 style="font-size:24px;">USE PLAYER</h2><p style="color:var(--primary);font-weight:700;margin-top:6px;">Developed by Joseph MR</p>
      <p style="font-size:12px;color:var(--muted);margin-top:10px;" id="aboutInfo"></p>
    </div>
  </section>
</main>

<nav class="dock">
  <button class="active" onclick="go('library',this)">المكتبة</button>
  <button onclick="go('music',this)">الموسيقى</button>
  <button onclick="go('video',this)">الفيديو</button>
  <button onclick="go('studio',this)">الصور والفلاتر</button>
  <button onclick="go('templates',this)">القوالب</button>
  <button onclick="go('settings',this)">الإعدادات</button>
</nav>

<script id="embedded-templates" type="application/json">${payload}</script>
<script>
const TPL = JSON.parse(document.getElementById("embedded-templates").textContent);
const DB_NAME = "use_player_standalone_db";
let items = [], playlists = JSON.parse(localStorage.getItem("up_playlists") || "[]");
let activeIdx = -1, repeat = false, thinking = false, curFilter = "none", selectedVideoTpl = null, musicTplOn = false;
const FILTERS = [["none","الأصلي"],["contrast(1.18) saturate(1.25) hue-rotate(-8deg)","سينمائي"],["grayscale(1) contrast(1.4)","أبيض وأسود"],["sepia(.65) contrast(1.1)","سيبيا"],["saturate(1.6) contrast(1.12)","حيوي"],["brightness(1.08) hue-rotate(-18deg)","بارد"],["sepia(.32) saturate(1.38) brightness(1.06)","ذهبي"],["contrast(1.3) hue-rotate(24deg) saturate(1.5)","سايبربانك"]];

function openDb(){return new Promise((res,rej)=>{const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains("media"))r.result.createObjectStore("media",{keyPath:"id"});};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
async function saveItem(o){const db=await openDb();return new Promise(res=>{const tx=db.transaction("media","readwrite");tx.objectStore("media").put(o);tx.oncomplete=res;});}
async function deleteItem(id){const db=await openDb();return new Promise(res=>{const tx=db.transaction("media","readwrite");tx.objectStore("media").delete(id);tx.oncomplete=res;});}
async function loadItems(){const db=await openDb();return new Promise(res=>{const q=db.transaction("media","readonly").objectStore("media").getAll();q.onsuccess=()=>res(q.result||[]);});}

function go(id,btn){document.querySelectorAll(".tab").forEach(t=>t.classList.remove("active"));document.getElementById("tab-"+id).classList.add("active");document.querySelectorAll(".dock button").forEach(b=>b.classList.remove("active"));if(btn&&btn.closest(".dock"))btn.classList.add("active");closeSide();if(id==="danger")renderDanger();if(id==="templates")renderTemplates();if(id==="about")aboutInfo();if(id==="settings")typeStats();}
function openSide(){document.getElementById("side").classList.add("open");document.getElementById("scrim").classList.add("open");}
function closeSide(){document.getElementById("side").classList.remove("open");document.getElementById("scrim").classList.remove("open");}
function setTheme(t){document.body.dataset.theme=t;localStorage.setItem("up_theme",t);}

function renderLibrary(){
  document.getElementById("libStats").textContent=items.length+" ملف";
  document.getElementById("libraryGrid").innerHTML=items.length===0?'<div class="panel" style="grid-column:1/-1;text-align:center;color:var(--muted);padding:32px;">اضغط «+ استيراد» لإضافة ملفات — تُحفظ داخل IndexedDB وتعمل دون إنترنت.</div>':items.map((m,i)=>'<div class="panel" style="display:flex;flex-direction:column;gap:8px;"><strong style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">'+esc(m.name)+'</strong><span style="font-size:11px;color:var(--muted);">'+m.type+' · '+Math.round(m.size/1024)+' KB</span><button class="primary" onclick="playItem('+i+')">تشغيل / عرض</button></div>').join("");
  typeStats();
}
function esc(s){return String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
function typeStats(){const c={audio:0,video:0,image:0,other:0};items.forEach(m=>{const k=m.type.split("/")[0];c[c[k]!==undefined?k:"other"]++;});const el=document.getElementById("typeStats");if(el)el.innerHTML="صوت: "+c.audio+" · فيديو: "+c.video+" · صور: "+c.image+" · أخرى: "+c.other+"<br>الإجمالي: "+items.length;}

function playItem(i){
  activeIdx=i;const m=items[i];if(!m)return;const url=URL.createObjectURL(m.blob);
  if(m.type.startsWith("audio/")){const a=document.getElementById("audioEl");a.src=url;a.play();document.getElementById("trackTitle").textContent=m.name;const c=document.getElementById("coverImg");c.classList.add("spin");go("music",document.querySelectorAll(".dock button")[1]);}
  else if(m.type.startsWith("video/")){document.getElementById("audioEl").pause();setVideo(url);go("video",document.querySelectorAll(".dock button")[2]);}
  else if(m.type.startsWith("image/")){document.getElementById("studioImg").src=url;go("studio",document.querySelectorAll(".dock button")[3]);}
  else window.open(url,"_blank");
}
function setVideo(url){
  const v=document.getElementById("videoEl"),host=document.getElementById("tplHost");
  if(selectedVideoTpl){const t=TPL.video.find(x=>x.id===selectedVideoTpl);if(t){v.style.display="none";host.style.display="block";host.innerHTML='<iframe title="'+esc(t.name)+'" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" allow="autoplay; fullscreen" style="width:100%;height:100%;border:0;"></iframe>';host.firstChild.srcdoc=t.html.replace(/(<video\\b[^>]*?\\ssrc\\s*=\\s*["'])[^"']*(["'])/gi,"$1"+url+"$2").replace(/(<source\\b[^>]*?\\ssrc\\s*=\\s*["'])[^"']*\\.(mp4|webm|mov|m4v|ogv|mkv)(["'])/gi,"$1"+url+"$3");return;}}
  host.style.display="none";host.innerHTML="";v.style.display="block";v.src=url;v.play().catch(()=>{});
}
function toggleAudio(){const a=document.getElementById("audioEl");a.paused?a.play():a.pause();}
function toggleRepeat(){repeat=!repeat;document.getElementById("audioEl").loop=repeat;document.getElementById("repeatBtn").textContent="🔁 تكرار: "+(repeat?"مفعّل":"إيقاف");}
function nextTrack(){const a=items.map((m,i)=>[m,i]).filter(([m])=>m.type.startsWith("audio/"));if(a.length)playItem(a[(a.findIndex(([,i])=>i===activeIdx)+1)%a.length][1]);}
function prevTrack(){const a=items.map((m,i)=>[m,i]).filter(([m])=>m.type.startsWith("audio/"));if(a.length)playItem(a[(a.findIndex(([,i])=>i===activeIdx)-1+a.length)%a.length][1]);}
document.getElementById("audioEl").onplay=()=>document.getElementById("coverImg").classList.add("spin");
document.getElementById("audioEl").onpause=()=>document.getElementById("coverImg").classList.remove("spin");
document.getElementById("audioEl").onended=()=>{if(repeat){document.getElementById("audioEl").play();}else nextTrack();};

document.getElementById("fileInput").onchange=async(e)=>{for(const f of e.target.files){const o={id:"med_"+Date.now()+"_"+Math.random().toString(36).slice(2),name:f.name,type:f.type||"application/octet-stream",size:f.size,blob:f};await saveItem(o);items.push(o);}renderLibrary();e.target.value="";};

function createPlaylist(){const n=document.getElementById("plName").value.trim();if(!n)return;playlists.push({name:n,count:items.length});localStorage.setItem("up_playlists",JSON.stringify(playlists));document.getElementById("plName").value="";renderPlaylists();}
function renderPlaylists(){document.getElementById("playlistsGrid").innerHTML=playlists.length===0?'<div class="panel" style="color:var(--muted);">لا توجد قوائم بعد.</div>':playlists.map(p=>'<div class="panel"><strong>'+esc(p.name)+'</strong><p style="font-size:11px;color:var(--muted);">'+p.count+' عنصر</p></div>').join("");}

function renderFilters(){const src=document.getElementById("studioImg").src;document.getElementById("filterGrid").innerHTML=FILTERS.map(([css,l])=>'<button onclick="applyFilter(\\''+css+'\\')" style="padding:8px;"><div style="aspect-ratio:4/3;border-radius:12px;overflow:hidden;margin-bottom:6px;background:#000;"><img src="'+src+'" style="width:100%;height:100%;object-fit:cover;filter:'+css+';" /></div>'+l+'</button>').join("");}
function applyFilter(css){curFilter=css;document.getElementById("studioImg").style.filter=css;}
function exportFilteredImage(){const img=document.getElementById("studioImg");if(!img.src)return;const c=document.createElement("canvas");c.width=img.naturalWidth||800;c.height=img.naturalHeight||600;const ctx=c.getContext("2d");ctx.filter=curFilter;ctx.drawImage(img,0,0,c.width,c.height);c.toBlob(b=>{const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="use-player-edited.jpg";a.click();},"image/jpeg",.92);}

const vEl=document.getElementById("videoEl"),vStage=document.getElementById("videoStage"),vOsd=document.getElementById("videoOsd");
document.getElementById("vidVol").oninput=(e)=>{vEl.volume=Number(e.target.value);};
let tapT=0,tapS="",cum=0;
vStage.addEventListener("pointerup",(e)=>{const r=vStage.getBoundingClientRect();const side=(e.clientX-r.left)/r.width>.5?"r":"l";const now=Date.now();if(now-tapT<320&&tapS===side){cum+=10;vEl.currentTime=Math.max(0,vEl.currentTime+(side==="r"?10:-10));vOsd.textContent=(side==="r"?"+":"-")+cum+"s";vOsd.style.display="block";clearTimeout(window.__osdT);window.__osdT=setTimeout(()=>{vOsd.style.display="none";cum=0;},900);}tapT=now;tapS=side;});

function renderTemplates(){
  document.getElementById("musicTplFrame").srcdoc=TPL.music;
  document.getElementById("videoTplGrid").innerHTML='<div class="tplcard'+(selectedVideoTpl===null?' active':'')+'" style="cursor:pointer" onclick="pickVideoTpl(null)"><div class="tplwrap" style="display:flex;align-items:center;justify-content:center;background:#111;color:#fff;">الأصلي (بدون قالب)</div><div style="padding:10px;font-size:12px;display:flex;justify-content:space-between;"><strong>المشغل الأصلي</strong><span>'+(selectedVideoTpl===null?"مُفعّل":"")+'</span></div></div>'+
    TPL.video.map(t=>'<div class="tplcard'+(selectedVideoTpl===t.id?' active':'')+'"><div class="tplwrap"><iframe loading="lazy" sandbox="allow-scripts allow-same-origin" srcdoc="'+t.html.replace(/"/g,"&quot;")+'"></iframe></div><div style="padding:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;"><div style="min-width:0;"><strong style="font-size:12px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">'+esc(t.name)+'</strong><span style="font-size:10px;color:var(--muted);">'+t.family+'</span></div><button class="primary" onclick="pickVideoTpl(\\''+t.id+'\\')">'+(selectedVideoTpl===t.id?"مُفعّل":"تطبيق")+'</button></div></div>').join("");
  document.getElementById("tplStatus").textContent="القالب الحالي للفيديو: "+(selectedVideoTpl?(TPL.video.find(x=>x.id===selectedVideoTpl)||{}).name:"الأصلي");
}
function pickVideoTpl(id){selectedVideoTpl=id;renderTemplates();}
function applyMusicTpl(){musicTplOn=!musicTplOn;alert(musicTplOn?"تم تفعيل قالب مشغل الموسيقى المرجعي في تبويب القوالب.":"تم إلغاء القالب.");}

function renderDanger(){
  (async()=>{
    const dbs=(await indexedDB.databases?.())||[];
    document.getElementById("idbList").innerHTML=dbs.map(d=>'<div class="row"><span style="font-family:monospace;">'+esc(d.name)+' v'+(d.version||0)+'</span><button onclick="dropDb(\\''+esc(d.name)+'\\')">حذف القاعدة</button></div>').join("")||'<div style="color:var(--muted);font-size:12px;">لا توجد قواعد</div>';
    document.getElementById("dangerFiles").innerHTML=items.map(m=>'<div class="row"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:70%;">'+esc(m.name)+' · '+Math.round(m.size/1024)+' KB</span><button onclick="delFile(\\''+m.id+'\\')">حذف من IndexedDB والمكتبة</button></div>').join("")||'<div style="color:var(--muted);font-size:12px;">لا توجد ملفات</div>';
    document.getElementById("lsList").innerHTML=Object.keys(localStorage).map(k=>'<div class="row"><span>'+esc(k)+'</span><button onclick="localStorage.removeItem(\\''+esc(k)+'\\');renderDanger()">حذف</button></div>').join("")||'<div style="color:var(--muted);font-size:12px;">فارغ</div>';
    document.getElementById("cookieList").innerHTML=(document.cookie?document.cookie.split(";"):[]).map(c=>c.trim()).filter(Boolean).map(c=>{const n=c.split("=")[0];return '<div class="row"><span>'+esc(n)+'</span><button onclick="document.cookie=\\''+n+'=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/\\';renderDanger()">حذف</button></div>';}).join("")||'<div style="color:var(--muted);font-size:12px;">لا توجد كوكيز</div>';
  })();
}
async function delFile(id){await deleteItem(id);items=items.filter(m=>m.id!==id);renderLibrary();renderDanger();}
async function dropDb(name){indexedDB.deleteDatabase(name);setTimeout(()=>{renderDanger();},300);}
function clearLocalStorage(){if(confirm("حذف كل localStorage؟")){localStorage.clear();renderDanger();}}
function clearCookies(){document.cookie.split(";").forEach(c=>{const n=c.split("=")[0].trim();if(n)document.cookie=n+"=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";});renderDanger();}
async function wipeAll(){if(!confirm("مسح كل بيانات USE PLAYER المحلية؟"))return;for(const d of (await indexedDB.databases?.())||[])if(d.name)indexedDB.deleteDatabase(d.name);localStorage.clear();clearCookies();setTimeout(()=>location.reload(),400);}

function aboutInfo(){document.getElementById("aboutInfo").textContent="الرابط: "+location.href+" · الاتصال: "+(navigator.onLine?"متصل":"غير متصل")+" · الملفات: "+items.length+" · القوالب: 1 موسيقى + "+TPL.video.length+" فيديو";}

let aiLast="";
function toggleThinking(){thinking=!thinking;document.getElementById("thinkBtn").textContent="🧠 Thinking: "+(thinking?"مفعّل":"إيقاف");}
function addMsg(role,txt){const d=document.createElement("div");d.className="msg "+role;d.textContent=txt;const box=document.getElementById("chatBox");box.appendChild(d);box.scrollTop=box.scrollHeight;}
function sendAi(e){e.preventDefault();const q=document.getElementById("aiInput").value.trim();if(!q)return;document.getElementById("aiInput").value="";addMsg("user",q);
  let r="أقدر أساعدك في: تشغيل الملفات، الثيمات، القوالب، الإعدادات الخطرة، وتشخيص الأخطاء مثل 104203.";
  if(/104203/.test(q))r="تقرير #104203: الملف مفقود من التخزين. الحل: أعد استيراده أو اربط مجلده من جديد؛ الكوكيز/المتصفح إذا مُسحت تفقد النسخ داخل IndexedDB.";
  else if(/شغل.*(اي|أي|حاجه|حاجة)/.test(q)){const a=items.findIndex(x=>x.type.startsWith("audio/"));if(a>=0){playItem(a);r="شغّلتلك «"+items[a].name+"».";}else r="المكتبة فاضية — استورد أغنية الأول.";}
  else if(/سينما|ذهب/.test(q)){setTheme("cinema");r="غيرتلك الثيم لسينما ذهبية.";}
  else if(/فاتح|ابيض|أبيض/.test(q)){setTheme("light");r="فعّلت الثيم الفاتح.";}
  else if(/زجاج/.test(q)){setTheme("glass");r="فعّلت زجاج المستقبل.";}
  addMsg("ai",(thinking?"[Thinking] ":"")+r);}

(async()=>{
  const t=localStorage.getItem("up_theme");if(t)setTheme(t);
  items=await loadItems();
  const sample=items.find(m=>m.type.startsWith("image/"));
  if(sample){document.getElementById("studioImg").src=URL.createObjectURL(sample.blob);}
  renderLibrary();renderPlaylists();renderFilters();renderTemplates();
  addMsg("ai","أهلاً بيك في USE PLAYER — النسخة المستقلة (تطوير Joseph MR).");
})();
</script>
</body>
</html>`;

fs.writeFileSync(path.join(root, "USE PLAYER.html"), html, "utf-8");
fs.mkdirSync(path.join(root, "public"), { recursive: true });
fs.writeFileSync(path.join(root, "public", "USE PLAYER.html"), html, "utf-8");
console.log(`Built USE PLAYER.html (${(Buffer.byteLength(html, "utf-8") / 1024 / 1024).toFixed(2)} MB) with ${VIDEO.length} video templates + music template embedded.`);
