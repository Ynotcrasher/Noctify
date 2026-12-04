(() => {
'use strict';
const KEY='noctify:mini:v3';
const sizes={capsule:{ghost:[264,52],compact:[304,210],full:[350,320]},classic:{ghost:[264,52],compact:[304,210],full:[350,290]}};
let cfg={layout:'capsule',mode:'compact',idle:85,dim:false,inherit:false,accent:'#1ed760',placement:'floating',position:null},session=null,opening=false,retries=0;
try{const v=JSON.parse(localStorage.getItem(KEY)||localStorage.getItem('noctify:mini:v2')||'{}');if(Object.hasOwn(sizes,v.layout))cfg.layout=v.layout;if(Object.hasOwn(sizes.capsule,v.mode))cfg.mode=v.mode;if(Number.isFinite(v.idle))cfg.idle=Math.min(100,Math.max(30,v.idle));if(localStorage.getItem(KEY)&&typeof v.dim==='boolean')cfg.dim=v.dim;if(typeof v.inherit==='boolean')cfg.inherit=v.inherit;if(/^#[0-9a-f]{6}$/i.test(v.accent))cfg.accent=v.accent;if(['floating','island'].includes(v.placement))cfg.placement=v.placement;if(v.position&&Number.isFinite(v.position.x)&&Number.isFinite(v.position.y))cfg.position={x:Math.max(0,v.position.x),y:Math.max(0,v.position.y)};}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(cfg));}catch{}};
const player=()=>window.Spicetify.Player;
const notify=m=>{try{window.Spicetify.showNotification(m);}catch{}};
const fmt=ms=>{const s=Math.max(0,Math.floor((Number(ms)||0)/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
const clean=v=>String(v||'').replace(/\s+/g,' ').trim();
const icons={prev:'<path d="M6 5v14M19 5 8 12l11 7z"/>',next:'<path d="M18 5v14M5 5l11 7-11 7z"/>',play:'<path d="m9 5 12 7-12 7z" fill="currentColor" stroke="none"/>',pause:'<path d="M9 5v14M15 5v14" stroke-width="3.5"/>',settings:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',expand:'<path d="m7 14 5-5 5 5"/>',collapse:'<path d="m7 10 5 5 5-5"/>',moon:'<path d="M20 15A8.5 8.5 0 0 1 9 4 8.5 8.5 0 1 0 20 15Z" fill="currentColor" stroke="none"/>'};
const lyricCache=new Map();
function trackId(item){const m=item?.metadata||{};for(const v of [item?.uri,m.uri,m.track_uri,item?.id]){const a=String(v||'').match(/^(?:spotify:track:)?([A-Za-z0-9]{22})$/);if(a)return a[1];}return '';}
function parseLyrics(data){const l=data?.lyrics;if(!l||!Array.isArray(l.lines))return null;const synced=['LINE_SYNCED','SYLLABLE_SYNCED'].includes(l.syncType);const rows=l.lines.slice(0,2000).map(x=>({at:Number(x.startTimeMs),text:clean(x.words).slice(0,300)})).filter(x=>Number.isFinite(x.at)&&x.at>=0);if(!rows.length)return null;return {synced,rows:rows.sort((a,b)=>a.at-b.at)};}
function requestLyrics(id){if(lyricCache.has(id))return lyricCache.get(id);const job=Promise.resolve().then(()=>window.Spicetify.CosmosAsync.get('https://spclient.wg.spotify.com/color-lyrics/v2/track/'+id+'?format=json&vocalRemoval=false&market=from_token')).then(parseLyrics).catch(()=>null);lyricCache.set(id,job);if(lyricCache.size>12)lyricCache.delete(lyricCache.keys().next().value);return job;}
function lyricAt(rows,at){let lo=0,hi=rows.length;while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid].at<=at)lo=mid+1;else hi=mid;}return lo?rows[lo-1].text:'';}
const CSS=`
#nf-mini-host{font:13px system-ui,-apple-system,Segoe UI,sans-serif;container-type:size;box-sizing:border-box}
#nf-mini,#nf-mini *{box-sizing:border-box}#nf-mini [hidden]{display:none!important}
#nf-mini{width:100%;height:100%;min-height:0;position:relative;display:flex;flex-direction:column;color:var(--fg);isolation:isolate;overflow:hidden;background:var(--bg);border-radius:24px;padding:0;line-height:1.25}
#nf-mini[data-idle=true]{opacity:var(--idle)}
#nf-mini .nf-top{display:flex;align-items:stretch;gap:0;height:34px;flex:none;margin:0 9px;position:relative}
#nf-mini .nf-brand{display:flex;align-items:center;gap:5px;padding:0 11px;border-radius:19px 19px 0 0;background:var(--card);font-size:13px;font-weight:750;color:var(--accent);flex:1;min-width:0}
#nf-mini .nf-brand svg{width:19px;height:19px;flex:none}
#nf-mini .nf-clock{align-self:end;background:var(--accent);color:var(--on-accent);font-weight:750;padding:5px 11px;border-radius:15px 15px 0 0;font-size:11px;letter-spacing:.03em;font-variant-numeric:tabular-nums}
#nf-mini .nf-main{min-height:0;flex:1;display:flex;flex-direction:column;gap:7px;padding:9px 12px 11px;background:linear-gradient(155deg,var(--card),var(--bg) 72%);border:1px solid color-mix(in srgb,var(--accent) 28%,transparent);border-radius:19px;position:relative}
#nf-mini .nf-feature{flex:1;min-height:42px;display:flex;align-items:center;gap:10px;background:color-mix(in srgb,var(--bg) 82%,var(--accent));border:1px solid color-mix(in srgb,var(--fg) 11%,transparent);border-radius:14px;padding:7px 9px;overflow:hidden}
#nf-mini .nf-cover{height:clamp(38px,16cqh,100px);width:clamp(38px,16cqh,100px);aspect-ratio:1;flex:none;display:grid;place-items:center;position:relative;border-radius:9px;background:color-mix(in srgb,var(--accent) 12%,var(--bg));overflow:hidden;color:var(--accent)}
#nf-mini .nf-cover img{width:100%;height:100%;object-fit:cover;position:absolute;inset:0}#nf-mini .nf-cover svg{width:25px;height:25px}
#nf-mini .nf-info{min-width:0;flex:1;display:flex;flex-direction:column;gap:4px}#nf-mini .nf-kicker{font-size:9px;letter-spacing:.08em;font-weight:750;color:var(--muted);text-transform:uppercase}
#nf-mini .nf-lyric{color:var(--accent);font-size:12px;font-weight:600;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
#nf-mini .nf-meta{text-align:center;min-width:0;flex:none}#nf-mini .nf-name,#nf-mini .nf-artist{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#nf-mini .nf-name{font-weight:750;font-size:13px}#nf-mini .nf-artist{color:var(--muted);font-size:11px}
#nf-mini .nf-progress{display:flex;flex-direction:column;gap:1px;flex:none}#nf-mini input[type=range]{appearance:none;width:100%;height:12px;margin:0;cursor:pointer;background:transparent;accent-color:var(--accent)}#nf-mini input[type=range]::-webkit-slider-runnable-track{height:3px;border-radius:3px;background:linear-gradient(90deg,var(--accent) var(--played,0%),color-mix(in srgb,var(--fg) 20%,transparent) var(--played,0%))}#nf-mini input[type=range]::-webkit-slider-thumb{appearance:none;height:9px;width:9px;margin-top:-3px;border-radius:50%;background:var(--accent)}
#nf-mini .nf-times{display:flex;justify-content:space-between;font-size:9px;color:var(--muted);font-variant-numeric:tabular-nums}
#nf-mini .nf-controls{display:flex;align-items:center;justify-content:center;gap:clamp(8px,4cqw,17px);flex:none;position:relative}
#nf-mini button,#nf-mini select{font:inherit;color:var(--fg);border:0;background:transparent;cursor:pointer;min-width:0}#nf-mini button:focus-visible,#nf-mini select:focus-visible,#nf-mini input:focus-visible{outline:1px solid var(--accent);outline-offset:2px}#nf-mini button:hover{color:var(--accent)}
#nf-mini .nf-icon{width:25px;height:25px;display:grid;place-items:center;padding:0;border-radius:50%;flex:none}#nf-mini .nf-icon svg{width:17px;height:17px}#nf-mini .nf-play{width:33px;height:33px;background:var(--accent);color:var(--on-accent)}#nf-mini .nf-play:hover{color:var(--on-accent);filter:brightness(1.1)}
#nf-mini .nf-tools{display:flex;align-items:center;gap:3px;position:absolute;right:0}#nf-mini .nf-tools .nf-icon{width:22px;height:22px;color:var(--muted)}#nf-mini .nf-tools .nf-icon svg{width:14px;height:14px}#nf-mini .nf-collapse{position:absolute;left:0;color:var(--muted)}
#nf-mini .nf-settings{position:absolute;inset:34px 0 0;z-index:5;background:var(--bg);border:1px solid var(--accent);border-radius:18px;padding:10px 12px;overflow:auto;display:flex;flex-direction:column;gap:7px}#nf-mini .nf-setting{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px}#nf-mini .nf-setting select{background:var(--card);padding:4px;border-radius:6px}#nf-mini .nf-setting input[type=range]{max-width:100px}#nf-mini .nf-setting input[type=checkbox]{accent-color:var(--accent)}
#nf-mini[data-layout=classic]{border-radius:12px}#nf-mini[data-layout=classic] .nf-top{margin:0;height:30px}#nf-mini[data-layout=classic] .nf-brand,#nf-mini[data-layout=classic] .nf-clock{border-radius:0;background:var(--card);color:var(--fg)}#nf-mini[data-layout=classic] .nf-main{border-radius:12px}#nf-mini[data-layout=classic] .nf-feature{background:transparent;border:0}
#nf-mini[data-mode=full] .nf-cover{width:clamp(42px,24cqh,130px);height:clamp(42px,24cqh,130px)}#nf-mini[data-mode=full] .nf-lyric{-webkit-line-clamp:4}
#nf-mini[data-mode=ghost]{justify-content:center;border-radius:999px}#nf-mini[data-mode=ghost] .nf-top,#nf-mini[data-mode=ghost] .nf-main{display:none}#nf-mini .nf-ghost{display:none}#nf-mini[data-mode=ghost] .nf-ghost{display:flex;align-items:center;gap:7px;padding:7px 9px;background:var(--card);border:1px solid var(--accent);border-radius:999px;margin:3px;min-width:0}#nf-mini .nf-ghost .nf-cover{width:29px;height:29px;border-radius:50%}#nf-mini .nf-ghost .nf-name{flex:1;text-align:left}#nf-mini[data-mode=ghost] .nf-settings{inset:0}
@container (min-height:310px){#nf-mini .nf-main{padding:13px 16px 15px;gap:12px}#nf-mini .nf-cover{width:clamp(72px,27cqh,150px);height:clamp(72px,27cqh,150px)}#nf-mini .nf-name{font-size:16px}#nf-mini .nf-artist{font-size:13px}#nf-mini .nf-lyric{font-size:14px;-webkit-line-clamp:3}#nf-mini .nf-play{width:39px;height:39px}#nf-mini .nf-top{height:39px}}
@container (max-height:205px){#nf-mini .nf-top{height:28px}#nf-mini .nf-main{padding:6px 9px;gap:3px}#nf-mini .nf-feature{padding:4px 7px;min-height:36px}#nf-mini .nf-cover{width:32px;height:32px}#nf-mini .nf-play{width:28px;height:28px}#nf-mini .nf-controls{gap:9px}}
@container (max-width:260px){#nf-mini .nf-main{padding-left:7px;padding-right:7px}#nf-mini .nf-controls{gap:4px}#nf-mini .nf-tools{gap:0}#nf-mini .nf-tools .nf-icon{width:19px}}

/* Capsule 2: one body, offset top tab, no nested frames. */
#nf-mini[data-layout=capsule]{background:transparent;border-radius:0;overflow:hidden;--shell:color-mix(in srgb,var(--bg) 84%,#151515)}
#nf-mini[data-layout=capsule] .nf-top{margin:0 12px 0 0;height:36px;isolation:isolate;gap:0;align-items:end}
#nf-mini[data-layout=capsule] .nf-brand{height:100%;flex:0 0 65%;padding:0 15px;font-size:16px;gap:6px;background:var(--shell);border-radius:23px 30px 0 0;position:relative;z-index:2;clip-path:polygon(0 0,86% 0,93% 12%,100% 100%,0 100%)}
#nf-mini[data-layout=capsule] .nf-brand svg{width:21px;height:21px}
#nf-mini[data-layout=capsule] .nf-clock{position:absolute;right:0;bottom:0;height:26px;width:44%;display:flex;align-items:center;justify-content:flex-end;padding:0 12px;border-radius:16px 23px 0 0;font-size:12px;z-index:1}
#nf-mini[data-layout=capsule] .nf-main{background:var(--shell);border:0;border-radius:0 21px 23px 23px;padding:8px 13px 10px;gap:5px;box-shadow:none}
#nf-mini[data-layout=capsule] .nf-feature{flex:1;min-height:42px;border:0;border-radius:14px;background:color-mix(in srgb,var(--shell) 89%,var(--fg));padding:6px 8px;gap:10px;box-shadow:inset 0 1px 0 #ffffff12}
#nf-mini[data-layout=capsule] .nf-cover{width:clamp(38px,22cqh,90px);height:clamp(38px,22cqh,90px);border-radius:9px}
#nf-mini[data-layout=capsule] .nf-kicker{color:var(--fg);font-size:9px;letter-spacing:.055em}
#nf-mini[data-layout=capsule] .nf-lyric{font-size:12px;font-weight:650}
#nf-mini[data-layout=capsule] .nf-name{font-size:14px;font-weight:650;line-height:1.2}
#nf-mini[data-layout=capsule] .nf-artist{font-size:11px;line-height:1.2}
#nf-mini[data-layout=capsule] .nf-progress{gap:0}
#nf-mini[data-layout=capsule] .nf-times{font-size:10px}
#nf-mini[data-layout=capsule] .nf-controls{gap:15px;min-height:34px}
#nf-mini[data-layout=capsule] .nf-play{width:34px;height:34px}
#nf-mini[data-layout=capsule] .nf-icon svg{width:19px;height:19px}
#nf-mini[data-layout=capsule] .nf-tools .nf-icon svg{width:15px;height:15px}
#nf-mini[data-layout=capsule] .nf-tools{gap:0}
#nf-mini[data-layout=capsule][data-mode=ghost]{background:transparent;justify-content:center}
#nf-mini[data-layout=capsule][data-mode=ghost] .nf-ghost{background:var(--shell);border:0;padding:8px 10px;margin:0}
#nf-mini[data-layout=capsule][data-mode=ghost] .nf-cover{width:30px;height:30px}
#nf-mini[data-layout=capsule] .nf-settings{background:var(--shell);border:0;border-radius:14px;inset:36px 0 0}
@container(max-height:205px){#nf-mini[data-layout=capsule] .nf-top{height:29px}#nf-mini[data-layout=capsule] .nf-brand{font-size:14px}#nf-mini[data-layout=capsule] .nf-clock{height:23px}#nf-mini[data-layout=capsule] .nf-main{padding:5px 10px 7px;gap:3px}#nf-mini[data-layout=capsule] .nf-cover{width:32px;height:32px}#nf-mini[data-layout=capsule] .nf-feature{min-height:36px;padding:4px 7px}#nf-mini[data-layout=capsule] .nf-controls{gap:9px;min-height:30px}#nf-mini[data-layout=capsule] .nf-play{width:30px;height:30px}}
@container(min-height:300px){#nf-mini[data-layout=capsule] .nf-main{padding:12px 16px 15px;gap:10px}#nf-mini[data-layout=capsule] .nf-cover{width:clamp(60px,26cqh,130px);height:clamp(60px,26cqh,130px)}#nf-mini[data-layout=capsule] .nf-lyric{font-size:14px}#nf-mini[data-layout=capsule] .nf-name{font-size:17px}}
@container(max-width:260px){#nf-mini[data-layout=capsule] .nf-controls{gap:5px}#nf-mini[data-layout=capsule] .nf-main{padding-left:8px;padding-right:8px}#nf-mini[data-layout=capsule] .nf-brand{padding-left:9px}#nf-mini[data-layout=capsule] .nf-clock{padding-right:8px}}

/* preserve the compact reference layout, single readable preview line. */
#nf-mini[data-layout=capsule] .nf-main{padding:6px 12px 9px;gap:5px}
#nf-mini[data-layout=capsule] .nf-feature{min-height:48px;flex:1;padding:5px 8px}
#nf-mini[data-layout=capsule] .nf-lyric{display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;font-size:12px;line-height:1.35}
#nf-mini[data-layout=capsule] .nf-info{gap:3px}
#nf-mini[data-layout=capsule] .nf-cover{width:clamp(32px,22cqh,76px);height:clamp(32px,22cqh,76px)}
#nf-mini[data-mode=ghost]{height:100%;justify-content:center;align-items:stretch;border-radius:8px;background:transparent}
#nf-mini[data-mode=ghost] .nf-ghost,#nf-mini[data-layout=capsule][data-mode=ghost] .nf-ghost{height:50px;max-height:100%;border-radius:8px;border:1px solid #ffffff18;padding:6px 9px;margin:0;gap:7px;background:var(--card)}
#nf-mini[data-mode=ghost] .nf-ghost .nf-name{font-size:13px;font-weight:700;min-width:0}
#nf-mini[data-mode=ghost] .nf-ghost .nf-cover{width:30px;height:30px;border-radius:7px}
#nf-mini[data-mode=ghost] .nf-ghost .nf-play{width:30px;height:30px}
#nf-mini[data-mode=ghost] .nf-ghost .nf-icon:not(.nf-play){width:23px;height:23px}
@container(max-height:195px){#nf-mini[data-mode]:not([data-mode=ghost]) .nf-top{height:26px}#nf-mini[data-mode]:not([data-mode=ghost]) .nf-main{gap:3px;padding:4px 9px 6px}#nf-mini[data-mode]:not([data-mode=ghost]) .nf-feature{min-height:32px;padding:3px 6px}#nf-mini[data-mode]:not([data-mode=ghost]) .nf-cover{width:30px;height:30px}#nf-mini[data-mode]:not([data-mode=ghost]) .nf-controls{min-height:28px;gap:8px}#nf-mini[data-mode]:not([data-mode=ghost]) .nf-play{width:28px;height:28px}}
/* content never stretches to the browser's remembered window height. */
#nf-mini-host{container-type:size;max-width:100vw;max-height:100vh}
#nf-mini .nf-top,#nf-mini .nf-ghost .nf-name,#nf-mini .nf-ghost .nf-cover{cursor:grab;touch-action:none;user-select:none}
#nf-mini[data-dragging=true] .nf-top,#nf-mini[data-dragging=true] .nf-ghost .nf-name{cursor:grabbing}
#nf-mini[data-mode=compact] .nf-feature{flex:0 0 50px;min-height:0}
#nf-mini[data-mode=compact] .nf-cover{width:38px;height:38px}
#nf-mini[data-mode=compact] .nf-main{flex:1;justify-content:space-between;min-height:0}
#nf-mini[data-mode=ghost] .nf-ghost .nf-cover{width:29px;height:29px}
#nf-mini[data-placement=island]{background:transparent;border-radius:24px;--shell:#101014}
#nf-mini[data-placement=island][data-mode=ghost] .nf-ghost{background:#101014;border:1px solid #ffffff20;border-radius:999px;height:48px;padding:7px 10px}
#nf-mini[data-placement=island][data-mode=ghost] .nf-name{color:#f4f4f6}
#nf-mini[data-placement=island]:not([data-mode=ghost]){background:#101014;border-radius:25px;padding:7px 8px}
#nf-mini[data-placement=island] .nf-top{margin:0;height:28px;align-items:center}
#nf-mini[data-placement=island] .nf-brand{background:transparent;clip-path:none;padding:0 7px;font-size:13px}
#nf-mini[data-placement=island] .nf-clock{background:transparent;color:var(--accent);width:auto;position:static;padding:0 8px;height:auto}
#nf-mini[data-placement=island] .nf-main{background:transparent;border:0;border-radius:0;padding:4px 7px 6px;gap:4px}
#nf-mini[data-placement=island] .nf-feature{background:#242428;border:0;box-shadow:none}
#nf-mini[data-placement=island] .nf-settings{background:#18181b}
@container(max-height:195px){#nf-mini[data-mode=compact] .nf-feature{flex-basis:39px}#nf-mini[data-mode=compact] .nf-cover{width:31px;height:31px}}

/* a centered, hover-driven island, separate from the floating player. */
#nf-mini-host[data-island=true]{overflow:hidden;border-radius:26px;box-shadow:none!important}
#nf-mini-host[data-island=true][data-inline=true]{left:50%!important;top:0!important;transform:translateX(-50%);transition:width 440ms cubic-bezier(.22,1,.36,1),height 440ms cubic-bezier(.22,1,.36,1);background:#101014}
#nf-mini[data-placement=island]{--shell:#101014;--fg:#f7f7f8;--muted:#aaaab4;color:var(--fg);border-radius:24px;background:#101014!important;justify-content:flex-start;user-select:none}
#nf-mini[data-placement=island] .nf-top,#nf-mini[data-placement=island] .nf-ghost .nf-name,#nf-mini[data-placement=island] .nf-ghost .nf-cover{cursor:default}
#nf-mini[data-placement=island][data-mode=ghost]{justify-content:flex-start;padding:0;border-radius:999px}
#nf-mini[data-placement=island][data-mode=ghost] .nf-ghost{height:46px;min-height:46px;max-height:none;border:0;margin:0;padding:7px 11px;gap:9px;border-radius:999px;background:#101014}
#nf-mini[data-placement=island] .nf-ghost .nf-cover{width:30px;height:30px;border-radius:8px}
#nf-mini[data-placement=island] .nf-ghost .nf-name{font-size:12px;font-weight:650}
#nf-mini[data-placement=island] .nf-ghost .nf-play{width:28px;height:28px;background:transparent;color:var(--accent)}
#nf-mini[data-placement=island] .nf-ghost .nf-island-expand,#nf-mini[data-placement=island] .nf-ghost .nf-island-close{display:none}#nf-mini[data-placement=island][data-requested-mode=compact][data-mode=ghost] .nf-ghost .nf-island-expand{display:grid}
#nf-mini .nf-signal{display:none;align-items:center;gap:2px;height:22px;flex:none;color:var(--accent)}
#nf-mini .nf-signal i{display:block;width:2px;background:currentColor;border-radius:3px}
#nf-mini[data-placement=island] .nf-signal{display:flex}
#nf-mini[data-placement=island][data-playing=false] .nf-signal{opacity:.45}
#nf-mini[data-placement=island]:not([data-mode=ghost]){padding:8px 12px 10px;border-radius:25px;gap:4px}
#nf-mini[data-placement=island]:not([data-mode=ghost]) .nf-top{height:25px;margin:0;flex:none}
#nf-mini[data-placement=island] .nf-brand{color:var(--accent);padding:0 4px;font-size:12px}
#nf-mini[data-placement=island] .nf-clock{color:#b9b9c1;padding:0 3px}
#nf-mini[data-placement=island]:not([data-mode=ghost]) .nf-main{padding:0 2px 1px;gap:6px;justify-content:space-between;min-height:0}
#nf-mini[data-placement=island]:not([data-mode=ghost]) .nf-feature{flex:0 0 52px;min-height:52px;background:#242429;border-radius:14px;padding:6px 8px}
#nf-mini[data-placement=island]:not([data-mode=ghost]) .nf-cover{width:40px;height:40px;border-radius:9px}
#nf-mini[data-placement=island] .nf-lyric{font-size:12px;white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.25}
#nf-mini[data-placement=island] .nf-controls{gap:20px;min-height:36px}
#nf-mini[data-placement=island] .nf-play{width:35px;height:35px}
#nf-mini[data-placement=island] .nf-name{font-size:13px}
#nf-mini[data-placement=island] .nf-settings{inset:30px 5px 5px;background:#18181b}
#nf-mini[data-placement=island][data-mode=compact] .nf-main,#nf-mini[data-placement=island][data-mode=compact] .nf-top{animation:nf-island-reveal 380ms cubic-bezier(.22,1,.36,1) both}
@keyframes nf-island-reveal{0%{opacity:0;transform:translateY(-10px) scale(.98)}100%{opacity:1;transform:none}}
#nf-mini-host[data-island=true][data-inline=true][data-concealed=true]{background:transparent!important;height:12px!important;overflow:visible;transition:none}
#nf-mini-host[data-island=true][data-inline=true][data-concealed=true] #nf-mini{opacity:0;pointer-events:none}
#nf-mini-host[data-island=true][data-inline=true]:not([data-concealed=true]) #nf-mini{transition:opacity 200ms ease}
#nf-mini[data-placement=island][data-mode=ghost] .nf-ghost{width:100%;max-width:254px;align-self:center}
#nf-mini[data-placement=island] .nf-play:active{transform:scale(.90)}
#nf-mini[data-placement=island] .nf-play{transition:transform 160ms ease,filter 160ms ease}
@media(prefers-reduced-motion:reduce){#nf-mini-host[data-island=true]{transition:none!important}#nf-mini[data-placement=island] .nf-main,#nf-mini[data-placement=island] .nf-top{animation:none!important}}

/* motion without backdrop blur or permanent animation loops. */
#nf-mini-host[data-island=true][data-inline=true]{transition:width 740ms cubic-bezier(.22,.82,.18,1),height 740ms cubic-bezier(.22,.82,.18,1),border-radius 580ms cubic-bezier(.22,.82,.18,1);border-radius:28px}
#nf-mini-host[data-island=true][data-inline=true][data-concealed=true]{transition:height 420ms cubic-bezier(.4,0,.2,1),background-color 300ms ease;overflow:hidden;background:transparent!important}
#nf-mini-host[data-island=true][data-inline=true] #nf-mini{transition:opacity 340ms ease,transform 420ms cubic-bezier(.22,.82,.18,1);transform-origin:50% 0}
#nf-mini-host[data-island=true][data-inline=true][data-concealed=true] #nf-mini{opacity:0;transform:scale(.88,.65)}
#nf-mini[data-placement=island][data-mode=compact] .nf-main,#nf-mini[data-placement=island][data-mode=compact] .nf-top{animation:none}
#nf-mini[data-placement=island][data-mode=compact] .nf-top{animation:nf-soft-in 460ms cubic-bezier(.2,.8,.2,1) both}
#nf-mini[data-placement=island][data-mode=compact] .nf-feature{animation:nf-soft-in 490ms cubic-bezier(.2,.8,.2,1) 35ms both}
#nf-mini[data-placement=island][data-mode=compact] .nf-meta{animation:nf-soft-in 490ms cubic-bezier(.2,.8,.2,1) 65ms both}
#nf-mini[data-placement=island][data-mode=compact] .nf-progress{animation:nf-soft-in 490ms cubic-bezier(.2,.8,.2,1) 90ms both}
#nf-mini[data-placement=island][data-mode=compact] .nf-controls{animation:nf-soft-in 490ms cubic-bezier(.2,.8,.2,1) 115ms both}
#nf-mini[data-placement=island][data-mode=ghost] .nf-ghost{animation:nf-pill-in 320ms cubic-bezier(.2,.8,.2,1) both}
#nf-mini[data-placement=island][data-closing=true] :is(.nf-main,.nf-top){animation:nf-soft-out 180ms ease-in both}
@keyframes nf-soft-in{from{opacity:0;transform:translateY(-7px) scale(.975)}to{opacity:1;transform:none}}
@keyframes nf-soft-out{from{opacity:1;transform:none}to{opacity:0;transform:translateY(-5px) scale(.98)}}
@keyframes nf-pill-in{from{opacity:.25;transform:translateY(-3px) scale(.94)}to{opacity:1;transform:none}}
#nf-mini[data-placement=floating]{transform-origin:50% 50%;transition:transform 240ms cubic-bezier(.2,.8,.2,1),opacity 240ms ease;will-change:auto}
#nf-mini[data-placement=floating][data-dragging=true]{transform:scale(.982);opacity:1;transition:transform 150ms cubic-bezier(.2,.8,.2,1);will-change:transform}
#nf-mini[data-placement=floating][data-dragging=true] :is(.nf-top,.nf-ghost .nf-name,.nf-ghost .nf-cover){cursor:grabbing}
#nf-mini-host[data-inline=true][data-island=false]{transition:box-shadow 240ms ease}
#nf-mini-host[data-inline=true][data-island=false][data-dragging=true]{box-shadow:0 15px 32px #0007!important}
#nf-mini .nf-icon{transition:transform 180ms cubic-bezier(.2,.8,.2,1),background-color 180ms ease,color 180ms ease}
#nf-mini .nf-icon:active{transform:scale(.9)}
@media(prefers-reduced-motion:reduce){#nf-mini-host,#nf-mini-host #nf-mini,#nf-mini .nf-icon{transition:none!important}#nf-mini[data-placement=island] :is(.nf-top,.nf-main,.nf-feature,.nf-meta,.nf-progress,.nf-controls,.nf-ghost){animation:none!important}#nf-mini[data-dragging=true]{transform:none!important}}
`;
function size(){return cfg.placement==='island'?({ghost:[254,48],compact:[350,220],full:[350,220]}[cfg.mode]):sizes[cfg.layout][cfg.mode];}
function finish(s){if(session!==s)return;session=null;if(s.titleMarker&&document.title===s.titleMarker)document.title=s.originalTitle||"Spotify";clearTimeout(s.hoverTimer);clearTimeout(s.leaveTimer);clearTimeout(s.hideTimer);clearTimeout(s.collapseTimer);s.hostObserver?.disconnect();s.observer?.disconnect();if(s.resizeHandler)(s.win||window).removeEventListener('resize',s.resizeHandler);if(s.dragFrame)(s.win||window).cancelAnimationFrame(s.dragFrame);clearInterval(s.clock);if(s.tickTimer)(s.win||window).clearInterval(s.tickTimer);for(const [event,fn] of s.events)try{player().removeEventListener?.(event,fn);}catch{}s.titleObserver?.disconnect();s.wrap.remove();s.style.remove();if(s.pip&&!s.win.closed)s.win.close();}
function render(s){
 const p=player(),d=s.doc;
 const e=(tag,cls,txt)=>{const n=d.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
 const svg=(name)=>{const n=d.createElementNS('http://www.w3.org/2000/svg','svg');n.setAttribute('viewBox','0 0 24 24');n.setAttribute('fill','none');n.setAttribute('stroke','currentColor');n.setAttribute('stroke-width','1.8');n.setAttribute('stroke-linecap','round');n.setAttribute('stroke-linejoin','round');n.setAttribute('aria-hidden','true');n.innerHTML=icons[name];return n;};
 const b=(icon,label,fn,cls='')=>{const n=e('button','nf-icon '+cls);n.type='button';n.title=label;n.setAttribute('aria-label',label);n.append(svg(icon));n.onclick=()=>{try{Promise.resolve(fn()).catch(()=>notify('Команда плеера недоступна'));}catch{notify('Команда плеера недоступна');}};return n;};
 const box=e('section');box.id='nf-mini';box.dataset.idle='false';box.setAttribute('aria-label','Noctify Mini');s.wrap.append(box);
 const top=e('div','nf-top'),brand=e('div','nf-brand'),clock=e('div','nf-clock');brand.append(svg('moon'),e('span','','Noctify'));top.append(brand,clock);
 const main=e('div','nf-main'),feature=e('div','nf-feature'),info=e('div','nf-info'),kicker=e('div','nf-kicker','ПРЕДПРОСМОТР ТЕКСТА'),line=e('div','nf-lyric');info.append(kicker,line);
 const cover=()=>{const wrap=e('div','nf-cover'),img=e('img');img.alt='';img.hidden=true;img.referrerPolicy='no-referrer';img.onerror=()=>{img.hidden=true;};wrap.append(svg('moon'),img);return [wrap,img];};
 const [coverMain,img]=cover(),[coverGhost,img2]=cover();feature.append(coverMain,info);
 const meta=e('div','nf-meta'),title=e('div','nf-name','Нет трека'),artist=e('div','nf-artist');meta.append(title,artist);
 const prog=e('div','nf-progress'),seek=e('input'),times=e('div','nf-times'),pos=e('span','','0:00'),dur=e('span','','0:00');seek.type='range';seek.min='0';seek.max='1000';seek.value='0';seek.setAttribute('aria-label','Позиция трека');times.append(pos,dur);prog.append(seek,times);
 const controls=e('div','nf-controls'),tools=e('div','nf-tools');const play=b('play','Воспроизвести или приостановить',()=>p.togglePlay(),'nf-play');const collapse=b('collapse','Свернуть в Ghost',()=>switchMode('ghost'),'nf-collapse');const settings=b('settings','Настройки мини-плеера',()=>{panel.hidden=!panel.hidden;});tools.append(settings,b('close','Закрыть',()=>finish(s)));controls.append(collapse,b('prev','Предыдущий трек',()=>p.back()),play,b('next','Следующий трек',()=>p.next()),tools);main.append(feature,meta,prog,controls);
 const ghost=e('div','nf-ghost'),gt=e('div','nf-name'),gp=b('play','Воспроизвести или приостановить',()=>{if(cfg.placement==='island')deferExpansion();return p.togglePlay();},'nf-play');const signal=e('span','nf-signal');signal.setAttribute('aria-hidden','true');for(const h of [5,12,18,10,15,6]){const bar=e('i');bar.style.height=h+'px';signal.append(bar);}ghost.append(coverGhost,gt,signal,gp,b('expand','Развернуть',()=>{if(cfg.placement==='island'&&s.pip){try{s.win.resizeTo(350,220);}catch{}}switchMode('compact');displayMode();},'nf-island-expand'),b('close','Закрыть',()=>finish(s),'nf-island-close'));ghost.tabIndex=0;ghost.setAttribute('aria-label','Мини-плеер: наведите курсор или нажмите Enter для раскрытия');
 const panel=e('div','nf-settings');panel.hidden=true;const ph=e('div','nf-setting');ph.append(e('strong','','Настройки Mini'),b('close','Закрыть настройки',()=>{panel.hidden=true;settings.focus();if(!pointerInside)hoverClose();}));panel.append(ph);
 function option(label,key,opts){const row=e('label','nf-setting'),n=e('select');n.setAttribute('aria-label',label);for(const [v,t] of opts){const o=e('option','',t);o.value=v;n.append(o);}n.value=cfg[key];n.onchange=()=>{cfg[key]=n.value;if(key==='placement'&&cfg.placement==='island')cfg.mode='ghost';if(cfg.placement==='island'&&cfg.mode==='full')cfg.mode='compact';save();panel.hidden=true;layout(true);theme();};row.append(e('span','',label),n);panel.append(row);return n;}
 const placementSelect=option('Положение','placement',[['floating','Свободное'],['island','Dynamic Island · сверху']]);
 const layoutSelect=option('Стиль','layout',[['capsule','Capsule'],['classic','Classic']]),modeSelect=option('Размер','mode',[['ghost','Ghost'],['compact','Компакт'],['full','Полный']]);
 const dimRow=e('label','nf-setting'),dim=e('input');dim.type='checkbox';dim.checked=cfg.dim;dim.onchange=()=>{cfg.dim=dim.checked;save();box.dataset.idle='false';};dimRow.append(e('span','','Приглушать в простое'),dim);panel.append(dimRow);
 const inheritRow=e('label','nf-setting'),inherit=e('input');inherit.type='checkbox';inherit.checked=cfg.inherit;inherit.onchange=()=>{cfg.inherit=inherit.checked;save();theme();};inheritRow.append(e('span','','Акцент из общей палитры'),inherit);panel.append(inheritRow);
 const accentRow=e('label','nf-setting'),accent=e('input');accent.type='color';accent.value=cfg.accent;accent.oninput=()=>{cfg.accent=accent.value;cfg.inherit=false;inherit.checked=false;theme();};accent.onchange=save;accentRow.append(e('span','','Цвет капсулы'),accent);panel.append(accentRow);
 const idleRow=e('label','nf-setting'),idle=e('input');idle.type='range';idle.min='30';idle.max='100';idle.value=String(cfg.idle);idle.style.setProperty('--played',(cfg.idle-30)/.7+'%');idle.oninput=()=>{cfg.idle=Number(idle.value);box.style.setProperty('--idle',cfg.idle/100);idle.style.setProperty('--played',(cfg.idle-30)/.7+'%');};idle.onchange=save;idleRow.append(e('span','','Яркость в простое'),idle);panel.append(idleRow);
 box.append(top,main,ghost,panel);
 let serial=Date.now()*10,drag=null;
 s.setIsland=()=>{cfg.placement='island';cfg.mode='ghost';save();panel.hidden=true;layout(true);theme();box.dataset.idle='false';hoverClose();};
 function nativeCommand(action='size',dx=0,dy=0){if(!s.pip)return;const [w,h]=size();const marker=`Noctify Mini | NF100 | ${cfg.placement} | ${w} | ${h} | ${action} | ${Math.round(dx)} | ${Math.round(dy)} | ${++serial}`;s.doc.title=marker;if(document.title!==s.titleMarker)s.originalTitle=document.title;s.titleMarker=marker;document.title=marker;}
 function positionInside(){if(s.pip)return;const [w,h]=size();const vw=window.innerWidth,vh=window.innerHeight;let x,y;if(cfg.placement==='island'){x=(vw-w)/2;y=0;}else if(cfg.position){x=cfg.position.x;y=cfg.position.y;}else{x=vw-w-16;y=vh-h-96;}s.wrap.style.left=Math.max(0,Math.min(vw-w,x))+'px';s.wrap.style.top=Math.max(0,Math.min(vh-h,y))+'px';s.wrap.style.right='auto';s.wrap.style.bottom='auto';}
 function displayMode(){const w=s.pip?s.win.innerWidth:s.wrap.clientWidth,h=s.pip?s.win.innerHeight:s.wrap.clientHeight;const constrained=cfg.placement==='island'&&(h<190||w<285);const mode=constrained?'ghost':cfg.mode;if(box.dataset.mode!==mode)box.dataset.mode=mode;if(box.dataset.requestedMode!==cfg.mode)box.dataset.requestedMode=cfg.mode;}
 function layout(resize){box.dataset.layout=cfg.layout;displayMode();box.dataset.placement=cfg.placement;for(const handle of [top,gt,coverGhost])handle.title=cfg.placement==='island'?'':'Перетащить мини-плеер';s.wrap.dataset.island=String(cfg.placement==='island');s.wrap.dataset.inline=String(!s.pip);if(cfg.placement!=='island')s.wrap.dataset.concealed='false';layoutSelect.value=cfg.layout;modeSelect.value=cfg.mode;placementSelect.value=cfg.placement;box.style.setProperty('--idle',cfg.idle/100);const [w,h]=size();s.wrap.style.width=w+'px';s.wrap.style.height=h+'px';if(s.pip){s.wrap.style.maxWidth='100vw';s.wrap.style.maxHeight='100vh';if(resize&&cfg.placement!=='island')try{s.win.resizeTo(w,h);}catch{}nativeCommand('size');}else positionInside();}
 s.resizeHandler=()=>{if(!s.pip&&!drag)positionInside();displayMode();};(s.win||window).addEventListener('resize',s.resizeHandler);if(!s.pip){s.hostObserver=new ResizeObserver(displayMode);s.hostObserver.observe(s.wrap);}
 function startDrag(ev){if(cfg.placement==='island'||ev.button!==0||ev.target.closest('button,select,input'))return;ev.preventDefault();const target=ev.currentTarget;target.setPointerCapture(ev.pointerId);const r=s.wrap.getBoundingClientRect();drag={id:ev.pointerId,x:ev.screenX,y:ev.screenY,cx:ev.clientX,cy:ev.clientY,left:r.left,top:r.top,target,moved:false,lastX:0,lastY:0};box.dataset.dragging='true';s.wrap.dataset.dragging='true';box.dataset.idle='false';}
 function flushDrag(){s.dragFrame=0;if(!drag?.moved)return;if(s.pip)nativeCommand('drag',drag.lastX,drag.lastY);else{cfg.position={x:Math.max(0,Math.min(window.innerWidth-s.wrap.offsetWidth,drag.left+drag.lastX)),y:Math.max(0,Math.min(window.innerHeight-s.wrap.offsetHeight,drag.top+drag.lastY))};positionInside();}}
 function moveDrag(ev){if(!drag||drag.id!==ev.pointerId)return;const dx=s.pip?ev.screenX-drag.x:ev.clientX-drag.cx,dy=s.pip?ev.screenY-drag.y:ev.clientY-drag.cy;if(!drag.moved&&Math.abs(dx)+Math.abs(dy)<4)return;if(!drag.moved){drag.moved=true;if(s.pip)nativeCommand('begin');}drag.lastX=dx;drag.lastY=dy;if(!s.dragFrame)s.dragFrame=(s.win||window).requestAnimationFrame(flushDrag);}
 function endDrag(ev){if(!drag||drag.id!==ev.pointerId)return;if(s.dragFrame){(s.win||window).cancelAnimationFrame(s.dragFrame);s.dragFrame=0;}if(drag.moved){if(ev.type==='pointerup'){drag.lastX=s.pip?ev.screenX-drag.x:ev.clientX-drag.cx;drag.lastY=s.pip?ev.screenY-drag.y:ev.clientY-drag.cy;}if(s.pip)nativeCommand('end',drag.lastX,drag.lastY);else flushDrag();save();}drag=null;box.dataset.dragging='false';s.wrap.dataset.dragging='false';}
 for(const handle of [top,gt,coverGhost]){handle.title='Перетащить мини-плеер';handle.addEventListener('pointerdown',startDrag);handle.addEventListener('pointermove',moveDrag);handle.addEventListener('pointerup',endDrag);handle.addEventListener('pointercancel',endDrag);handle.addEventListener('lostpointercapture',endDrag);}

 function switchMode(v){if(cfg.placement==='island'&&v==='full')v='compact';if(cfg.mode===v)return;cfg.mode=v;if(cfg.placement!=='island')save();panel.hidden=true;layout(true);box.dataset.idle='false';if(v!=='ghost')progress(true);}
 function cancelHover(){clearTimeout(s.hoverTimer);clearTimeout(s.leaveTimer);clearTimeout(s.hideTimer);clearTimeout(s.collapseTimer);box.dataset.closing='false';}
 let pointerInside=false;
 function armExpansion(){clearTimeout(s.hoverTimer);if(cfg.placement!=='island'||cfg.mode!=='ghost'||!pointerInside)return;s.hoverTimer=setTimeout(()=>{if(session===s&&cfg.placement==='island'&&cfg.mode==='ghost'&&pointerInside)switchMode('compact');},2000);}
 function deferExpansion(){armExpansion();}
 function hoverOpen(){pointerInside=true;if(cfg.placement!=='island')return;cancelHover();s.wrap.dataset.concealed='false';armExpansion();}
 function hoverClose(){pointerInside=false;if(cfg.placement!=='island')return;cancelHover();s.leaveTimer=setTimeout(()=>{if(session!==s||cfg.placement!=='island'||pointerInside||!panel.hidden||dragging)return;const collapse=()=>{if(session!==s||pointerInside||cfg.placement!=='island')return;box.dataset.closing='false';switchMode('ghost');if(!s.pip)s.hideTimer=setTimeout(()=>{if(session===s&&cfg.placement==='island'&&!pointerInside&&cfg.mode==='ghost')s.wrap.dataset.concealed='true';},1350);};if(cfg.mode!=='ghost'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){box.dataset.closing='true';s.collapseTimer=setTimeout(collapse,180);}else collapse();},550);}
 s.wrap.addEventListener('pointerenter',hoverOpen);s.wrap.addEventListener('pointerleave',hoverClose);
 s.wrap.addEventListener('pointermove',()=>{if(cfg.placement==='island'&&!pointerInside)hoverOpen();});
 gp.addEventListener('pointerdown',deferExpansion);
 ghost.addEventListener('keydown',ev=>{if(cfg.placement==='island'&&(ev.key==='Enter'||ev.key===' ')){ev.preventDefault();switchMode('compact');}});
 box.addEventListener('pointerup',()=>{if(cfg.placement==='island'&&!pointerInside)hoverClose();});
 
 function theme(){const c=getComputedStyle(document.documentElement);const map=[['bg','--noct-bg','#101014'],['card','--noct-panel','#19191e'],['accent','--noct-accent','#b48af0'],['fg','--noct-fg','#f4f4f6'],['muted','--noct-muted','#b4a6c8']];for(const [k,v,fb] of map){const val=k==='accent'&&!cfg.inherit&&cfg.layout==='capsule'?cfg.accent:c.getPropertyValue(v).trim()||fb;if(box.style.getPropertyValue('--'+k)!==val)box.style.setProperty('--'+k,val);}const h=box.style.getPropertyValue('--accent');const rgb=/^#[\da-f]{6}$/i.test(h)?[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)):[180,138,240];if(s.pip)s.doc.body.style.backgroundColor=cfg.placement==='island'?'#101014':box.style.getPropertyValue('--bg');box.style.setProperty('--on-accent',rgb[0]*.299+rgb[1]*.587+rgb[2]*.114>145?'#101014':'#fff');}
 const updateClock=()=>{clock.textContent=new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',hour12:false});};updateClock();s.clock=setInterval(updateClock,15000);
 let dragging=false,last=0,lastArt='',lastPlaying=null,changedAt=0;
 let lyricsId='',lyricsResult=null,lyricsLoading=false,lyricsGeneration=0;
 function preview(label,value){if(kicker.textContent!==label)kicker.textContent=label;if(line.textContent!==value){line.textContent=value;line.title=value;}}
 function updateLyric(){
  if(session!==s||cfg.mode==='ghost')return;
  const item=p.data?.item,id=trackId(item);
  if(id!==lyricsId){lyricsId=id;lyricsResult=null;lyricsLoading=false;lyricsGeneration++;}
  if(id&&!lyricsResult&&!lyricsLoading){
    lyricsLoading=true;const generation=lyricsGeneration;
    requestLyrics(id).then(result=>{if(session!==s||generation!==lyricsGeneration||id!==trackId(p.data?.item))return;lyricsResult=result||{unavailable:true};lyricsLoading=false;updateLyric();});
  }
  if(lyricsResult?.synced){const text=lyricAt(lyricsResult.rows,Number(p.getProgress?.())||0);preview('ТЕКУЩАЯ СТРОКА',text||'♪');return;}
  if(Date.now()-changedAt>600){const sel='.Root__cinema-view .lyrics-lyricsContent-active,.Root__main-view .lyrics-lyricsContent-active,.Root__cinema-view [data-testid="lyrics-line"][aria-current="true"],.Root__main-view [data-testid="lyrics-line"][aria-current="true"]';for(const n of document.querySelectorAll(sel)){if(n.getClientRects().length){const t=clean(n.textContent);if(t&&t.length<=300){preview('ТЕКУЩАЯ СТРОКА',t);return;}}}}
  if(lyricsResult?.rows?.length){preview('ТЕКСТ БЕЗ СИНХРОНИЗАЦИИ',lyricsResult.rows.find(x=>x.text)?.text||'Текст недоступен');return;}
  preview('ПРЕДПРОСМОТР ТЕКСТА',lyricsLoading?'Загрузка текста…':'Текст недоступен');
 }
 function progress(force=false){const now=Date.now();if(!force&&now-last<350)return;last=now;const total=Number(p.getDuration?.())||0,at=Number(p.getProgress?.())||0;if(!dragging){const ratio=total?Math.min(1,Math.max(0,at/total)):0;seek.value=String(Math.round(ratio*1000));seek.style.setProperty('--played',ratio*100+'%');pos.textContent=fmt(at);}dur.textContent=fmt(total);seek.disabled=total<=0;const playing=!!p.isPlaying?.();if(playing!==lastPlaying){lastPlaying=playing;box.dataset.playing=String(playing);for(const n of [play,gp])n.replaceChildren(svg(playing?'pause':'play'));}if(cfg.mode!=='ghost')updateLyric();}
 seek.oninput=()=>{dragging=true;const ratio=Number(seek.value)/1000;seek.style.setProperty('--played',ratio*100+'%');pos.textContent=fmt(ratio*(p.getDuration?.()||0));};seek.onchange=()=>{dragging=false;const t=p.getDuration?.()||0;if(t>0)p.seek(Math.min(t-1,Math.max(0,Number(seek.value)/1000*t)));progress(true);};seek.onblur=()=>{dragging=false;progress(true);};
 function song(){changedAt=Date.now();lyricsGeneration++;lyricsId='';lyricsResult=null;lyricsLoading=false;preview('ПРЕДПРОСМОТР ТЕКСТА','Загрузка текста…');const item=p.data?.item,m=item?.metadata||{};title.textContent=gt.textContent=clean(item?.name||m.title||'Нет трека');artist.textContent=clean(item?.artists?.map?.(x=>x.name).filter(Boolean).join(', ')||m.artist_name||m.artist||'');let u=m.image_xlarge_url||m.image_large_url||m.image_url||item?.album?.images?.[0]?.url||'';if(/^spotify:image:[a-f0-9]+$/i.test(u))u='https://i.scdn.co/image/'+u.split(':').pop();try{const url=new URL(u);if(url.protocol!=='https:'||url.hostname!=='i.scdn.co'||!/^\/image\/[a-zA-Z0-9]+$/.test(url.pathname))u='';}catch{u='';}if(u!==lastArt){lastArt=u;for(const n of [img,img2]){n.hidden=!u;if(u)n.src=u;else n.removeAttribute('src');}}progress(true);}
 const wake=()=>{box.dataset.idle='false';},sleep=()=>{if(cfg.placement!=='island'&&cfg.dim&&!box.matches(':focus-within')&&panel.hidden)box.dataset.idle='true';};box.addEventListener('pointerenter',wake);box.addEventListener('pointerleave',sleep);box.addEventListener('focusin',wake);box.addEventListener('focusout',()=>{if(!box.matches(':hover'))sleep();});box.addEventListener('keydown',ev=>{if(ev.key==='Escape'){ev.preventDefault();if(!panel.hidden){panel.hidden=true;if(!pointerInside)hoverClose();}else if(cfg.placement==='island'&&cfg.mode!=='ghost')switchMode('ghost');else finish(s);}});
 s.events=[['songchange',song],['onplaypause',()=>progress(true)],['onprogress',()=>progress(false)]];for(const [event,fn] of s.events)p.addEventListener(event,fn);s.observer=new MutationObserver(theme);s.observer.observe(document.documentElement,{attributes:true,attributeFilter:['style']});theme();layout(false);song();if(cfg.placement==='island'&&!s.pip)hoverClose();s.tickTimer=(s.win||window).setInterval(()=>{if(cfg.mode!=='ghost'&&!d.hidden)progress(false);},350);
}
async function open(island=false){if(session){if(island&&cfg.placement!=='island'){session.setIsland?.();return;}finish(session);return;}if(island){cfg.placement='island';cfg.mode='ghost';save();}else{cfg.placement='floating';if(cfg.mode==='ghost')cfg.mode='compact';}if(opening)return;opening=true;let win=null;try{const api=window.documentPictureInPicture;if(api?.window){notify('Сначала закрой уже открытый выносной плеер Spotify.');return;}if(api?.requestWindow)try{const [width,height]=size();win=await api.requestWindow({width,height,preferInitialWindowPlacement:true,disallowReturnToOpener:true});}catch{notify('Выносное окно недоступно. Открываю внутри Spotify.');}else notify('Выносное окно недоступно. Открываю внутри Spotify.');const doc=win?.document||document,style=doc.createElement('style');style.textContent=CSS;doc.head.append(style);const wrap=doc.createElement('div');wrap.id='nf-mini-host';if(win){doc.title='Noctify Mini';doc.body.style.cssText='margin:0;width:100vw;height:100vh;overflow:hidden;background:#101014;display:flex;align-items:flex-start;justify-content:center';wrap.style.cssText='flex:none;';}else wrap.style.cssText='position:fixed;right:16px;bottom:96px;z-index:2147483001;max-width:calc(100vw - 32px);box-shadow:0 6px 24px #0006;border-radius:24px;';doc.body.append(wrap);const s={pip:!!win,win,doc,wrap,style,events:[],observer:null,clock:null};session=s;if(win){win.addEventListener('pagehide',()=>finish(s),{once:true});const titleNode=document.querySelector('title');if(titleNode){s.titleObserver=new MutationObserver(()=>{if(session===s&&s.titleMarker&&document.title!==s.titleMarker){s.originalTitle=document.title;document.title=s.titleMarker;}});s.titleObserver.observe(titleNode,{childList:true,characterData:true,subtree:true});}}render(s);}catch(e){if(session)finish(session);else if(win&&!win.closed)win.close();notify('Не удалось открыть Noctify Mini.');console.warn('Noctify Mini',e);}finally{opening=false;}}
function init(){const s=window.Spicetify;if(!s?.Player||!s?.Topbar?.Button){if(retries++<120)setTimeout(init,250);return;}const icon='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="18" height="15" rx="4"/><path d="M7 9h10M7 13h5"/></svg>';try{new s.Topbar.Button('Noctify Mini',icon,()=>open());new s.Topbar.Button('Noctify Dynamic Island','<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="8" width="18" height="8" rx="4"/><circle cx="8" cy="12" r="1" fill="currentColor"/></svg>',()=>open(true));}catch{}try{if(s.Menu?.Item){new s.Menu.Item('Noctify Mini',false,()=>open()).register();new s.Menu.Item('Noctify Dynamic Island',false,()=>open(true)).register();}}catch{}document.addEventListener('keydown',e=>{if(e.ctrlKey&&e.altKey&&['KeyM','KeyI'].includes(e.code)&&!e.repeat&&!e.target?.closest?.('input,textarea,[contenteditable=true]')){e.preventDefault();open(e.code==='KeyI');}});}
init();
})();
