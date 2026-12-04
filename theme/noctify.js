(() => {
  "use strict";
  const KEY = "noctify:settings:v1";
  const palettes = {
    Amethyst: ["#100d16","#0c0911","#171020","#21182c","#30203f","#b48af0","#eee9fa","#b4a6c8"],
    Obsidian: ["#101010","#0a0a0a","#181818","#222222","#333333","#dedede","#f5f5f5","#b0b0b0"],
    Crimson: ["#170b10","#10080b","#211017","#30151e","#4c1d2d","#ff819b","#fff0f3","#d1a7b1"],
    Cyberpunk: ["#09141d","#070f18","#11222d","#15313d","#1e4754","#50e4e6","#e9ffff","#a5ccd0"],
    Midnight: ["#0b1020","#080b18","#131b32","#1d2942","#293d68","#91aaff","#f0f3ff","#acb9d9"],
    Emerald: ["#0c1712","#08100d","#11231b","#1a3026","#24503d","#70deb0","#eafff4","#a4cab9"]
  };
  const defaults = {theme:"Amethyst",mode:"balanced",motion:true,glow:true,rounded:true,gradient:true,art:false,glass:true,opacity:55,blur:16,dim:35,fit:"cover",custom:false};
  let state={...defaults}, overlay=null, priorFocus=null, topButton=null, wallpaper="", importing=false;
  const WALLKEY="noctify:wallpaper:v1";
  const root=document.documentElement;
  const live=document.createElement("style"); live.id="noctify-live-palette";
  const css = document.createElement("style");
  css.id="noctify-dev09-ui";
  css.textContent = [
    ":root{--noct-bg:#100d16;--noct-panel:#171020;--noct-accent:#b48af0;--noct-grad:#30203f;--noct-art:none;--noct-radius:14px;--noct-transition:.18s;--noct-shadow:none}",
    ".Root__main-view{background:var(--noct-art),radial-gradient(ellipse at 75% 0%,var(--noct-grad),var(--noct-bg) 70%) !important;background-size:cover!important;background-position:center!important}",
    ".Root__now-playing-bar{background:var(--noct-panel)!important;border-top:1px solid var(--noct-grad)}",
    ".main-card-card{border-radius:var(--noct-radius)!important;transition:background-color var(--noct-transition) ease,box-shadow var(--noct-transition) ease!important}",
    ".main-card-card:hover{box-shadow:var(--noct-shadow)!important}",
    ".main-trackList-trackListRow{border-radius:var(--noct-radius)!important}",
    ".main-trackList-trackListRow:hover{background-color:var(--noct-grad)!important}",
    "#noctify-overlay{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:#0009;padding:24px;color:var(--spice-text,#eee9fa);font:14px system-ui,sans-serif}",
    "#noctify-overlay *{box-sizing:border-box}",
    "#noctify-overlay .nf-panel{width:min(660px,100%);max-height:90vh;overflow:auto;background:var(--noct-bg);border:1px solid var(--noct-grad);border-radius:22px;padding:24px;box-shadow:0 22px 80px #0009}",
    "#noctify-overlay h1{font-size:25px;margin:0;letter-spacing:-.5px}",
    "#noctify-overlay h2{font-size:11px;text-transform:uppercase;letter-spacing:1.5px;color:var(--spice-subtext);margin:24px 0 12px}",
    "#noctify-overlay .nf-head,#noctify-overlay .nf-row{display:flex;align-items:center;justify-content:space-between;gap:12px}",
    "#noctify-overlay .nf-muted{color:var(--spice-subtext);font-size:12px;line-height:1.5}",
    "#noctify-overlay .nf-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}",
    "#noctify-overlay button{font:inherit;color:inherit;cursor:pointer;background:var(--noct-panel);border:1px solid var(--noct-grad);border-radius:10px;padding:9px 12px}",
    "#noctify-overlay button:focus-visible,#noctify-overlay input:focus-visible{outline:2px solid var(--noct-accent);outline-offset:2px}",
    "#noctify-overlay button[aria-pressed=true]{border:2px solid var(--noct-accent);padding:8px 11px}",
    "#noctify-overlay .nf-swatch{height:47px;border-radius:6px;margin-bottom:7px;display:flex;align-items:flex-end;padding:7px;gap:4px}",
    "#noctify-overlay .nf-swatch i{width:8px;border-radius:4px}",
    "#noctify-overlay .nf-row{padding:10px 0;border-bottom:1px solid var(--noct-grad)}",
    "#noctify-overlay input[type=checkbox]{accent-color:var(--noct-accent);width:18px;height:18px}",
    "#noctify-overlay .nf-modes{display:flex;gap:7px;flex-wrap:wrap}",
    "#noctify-overlay .nf-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:22px}",
    "@media(max-width:480px){#noctify-overlay{padding:10px}#noctify-overlay .nf-panel{padding:15px}#noctify-overlay .nf-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}",
    "@media(prefers-reduced-motion:reduce){.main-card-card{transition:none!important}}"
  ].join("\n");
  function load(){
    try {
      const v=JSON.parse(localStorage.getItem(KEY)||"{}");
      if(v && typeof v==="object"){
        if(Object.prototype.hasOwnProperty.call(palettes,v.theme))state.theme=v.theme;
        if(["eco","balanced","quality"].includes(v.mode))state.mode=v.mode;
        for(const k of ["motion","glow","rounded","gradient","art","glass","custom"])if(typeof v[k]==="boolean")state[k]=v[k];
        for(const [k,max] of [["opacity",100],["blur",32],["dim",90]])if(Number.isFinite(v[k]))state[k]=Math.max(0,Math.min(max,Math.round(v[k])));
        if(["cover","contain","100% 100%"].includes(v.fit))state.fit=v.fit;
      }
    wallpaper=localStorage.getItem(WALLKEY)||"";if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(wallpaper)||wallpaper.length>1800000){wallpaper="";state.custom=false;}
    }catch(e){console.warn("Noctify settings:",e);}
  }
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){console.warn("Noctify save:",e);}}
  function rgb(h){return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).join(",");}
  function set(k,v){root.style.setProperty(k,v,"important");}
  function updateGlass(){
    root.dataset.noctifyGlass=String(state.glass);root.dataset.noctifyWallpaper=String(state.custom&&!!wallpaper);
    const p=palettes[state.theme],alpha=state.opacity/100;
    set("--nf-glass","rgba("+rgb(p[0])+","+alpha+")");set("--nf-glass-side","rgba("+rgb(p[1])+","+alpha+")");set("--nf-glass-card","rgba("+rgb(p[3])+","+Math.min(.9,alpha*.75)+")");
    set("--nf-blur",state.glass&&state.mode!=="eco"&&!document.hidden?String(state.mode==="balanced"?Math.min(12,state.blur):state.blur)+"px":"0px");
    set("--nf-wall",state.custom&&wallpaper?'url("'+wallpaper+'")':"none");set("--nf-dim",String(state.dim/100));set("--nf-fit",state.fit);
  }
  function updateArt(){
    set("--noct-art","none");
    if(state.custom&&wallpaper||!state.art||state.mode==="eco"||document.hidden)return;
    const m=window.Spicetify?.Player?.data?.item?.metadata;
    let u=m?.image_xlarge_url||m?.image_large_url||m?.image_url;
    if(typeof u!=="string")return;
    if(/^spotify:image:[a-f0-9]+$/i.test(u))u="https://i.scdn.co/image/"+u.split(":").pop();
    try{
      const url=new URL(u);
      if(url.protocol!=="https:"||url.hostname!=="i.scdn.co"||!/^[a-zA-Z0-9/_-]+$/.test(url.pathname))return;
      set("--noct-art",'linear-gradient('+palettes[state.theme][0]+'aa,'+palettes[state.theme][0]+'df),url("'+url.origin+url.pathname+'")');
    }catch{}
  }
  function apply(){
    const [bg,side,bar,card,grad,accent,fg,muted]=palettes[state.theme];
    const colors={main:bg,sidebar:side,player:bar,card,shadow:side,"selected-row":accent,button:accent,"button-active":accent,"button-disabled":grad,"tab-active":grad,notification:grad,"notification-error":"#b54b72",misc:muted,text:fg,subtext:muted};
    for(const [k,v] of Object.entries(colors)){set("--spice-"+k,v);set("--spice-rgb-"+k,rgb(v));}
    set("--noct-bg",bg);set("--noct-panel",bar);set("--noct-accent",accent);
    set("--noct-side",side);set("--noct-card",card);set("--noct-fg",fg);set("--noct-muted",muted);
    const vars=Object.entries(colors).map(([k,v])=>"--spice-"+k+":"+v+"!important;--spice-rgb-"+k+":"+rgb(v)+"!important;").join("");
    live.textContent="html,body,#main,.Root,.encore-dark-theme,.encore-dark-theme .encore-base-set,.encore-dark-theme .encore-bright-accent-set{"+vars+"--background-base:"+bg+"!important;--background-highlight:"+card+"!important;--background-elevated-base:"+card+"!important;--background-elevated-highlight:"+grad+"!important;--text-base:"+fg+"!important;--text-subdued:"+muted+"!important;--text-bright-accent:"+accent+"!important;--essential-bright-accent:"+accent+"!important;}";
    root.dataset.noctifyTheme=state.theme;
    set("--noct-grad",state.gradient?grad:bg);
    set("--noct-radius",state.rounded?"14px":"0px");
    set("--noct-transition",state.motion&&state.mode!=="eco"&&!document.hidden?".18s":"0s");
    set("--noct-shadow",state.glow&&state.mode!=="eco"&&!document.hidden?"0 4px 16px "+accent+"33":"none");
    updateGlass();updateArt();
  }
  function el(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;}
  function btn(txt,cb){const n=el("button","",txt);n.type="button";n.addEventListener("click",cb);return n;}
  function change(k,v){state[k]=v;save();apply();refresh();}
  function close(){if(!overlay)return;overlay.remove();overlay=null;document.removeEventListener("keydown",keyHandler,true);if(priorFocus?.isConnected)priorFocus.focus();priorFocus=null;}
  function keyHandler(e){
    if(!overlay)return;
    if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close();return;}
    if(e.key!=="Tab")return;
    const a=[...overlay.querySelectorAll("button:not([disabled]),input:not([disabled]):not([hidden]),select:not([disabled])")];
    if(!a.length)return;
    if(e.shiftKey&&document.activeElement===a[0]){e.preventDefault();a.at(-1).focus();}
    else if(!e.shiftKey&&document.activeElement===a.at(-1)){e.preventDefault();a[0].focus();}
  }
  function refresh(){
    if(!overlay)return;
    for(const b of overlay.querySelectorAll("[data-theme]"))b.setAttribute("aria-pressed",String(b.dataset.theme===state.theme));
    for(const b of overlay.querySelectorAll("[data-mode]"))b.setAttribute("aria-pressed",String(b.dataset.mode===state.mode));
    for(const i of overlay.querySelectorAll("[data-range]")){i.value=state[i.dataset.range];i.disabled=i.dataset.range==="blur"&&state.mode==="eco";const o=i.parentElement.querySelector("output");if(o)o.textContent=i.value+(i.dataset.range==="blur"?" px":"%");}
    const fit=overlay.querySelector("[data-fit]");if(fit)fit.value=state.fit;
    const info=overlay.querySelector("#nf-wall-info");if(info)info.textContent=importing?"Обработка изображения…":wallpaper?"Фон сохранён локально":"Изображение не выбрано";
    for(const i of overlay.querySelectorAll("[data-option]")){i.checked=state[i.dataset.option];i.disabled=state.mode==="eco"&&["motion","glow","art"].includes(i.dataset.option);}
  }
  async function importWall(file){
    if(importing||!file)return;
    if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>20*1024*1024){wallNotice("Выберите PNG, JPG или WebP размером до 20 МБ.");return;}
    importing=true;refresh();let url="";
    try{
      url=URL.createObjectURL(file);
      const img=new Image();img.src=url;await img.decode();
      if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>50000000)throw Error("Слишком большое изображение");
      const scale=Math.min(1,1920/img.naturalWidth,1080/img.naturalHeight);
      const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
      const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)throw Error("Canvas недоступен");
      ctx.fillStyle=palettes[state.theme][0];ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
      let result=canvas.toDataURL("image/jpeg",.86);if(result.length>1800000)result=canvas.toDataURL("image/jpeg",.65);if(result.length>1800000)throw Error("Фон слишком большой");
      localStorage.setItem(WALLKEY,result);wallpaper=result;state.custom=true;save();apply();
      wallNotice("Фон установлен.");
    }catch(e){wallNotice("Не удалось импортировать фон: "+e.message);}
    finally{if(url)URL.revokeObjectURL(url);importing=false;refresh();}
  }
  function wallNotice(message){try{window.Spicetify.showNotification(message);}catch{console.warn(message);}const n=overlay?.querySelector("#nf-wall-message");if(n)n.textContent=message;}
  function open(){
    if(overlay){close();return;}
    priorFocus=document.activeElement;
    overlay=el("div");overlay.id="noctify-overlay";overlay.addEventListener("click",e=>{if(e.target===overlay)close();});
    const panel=el("section","nf-panel");panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","true");panel.setAttribute("aria-labelledby","nf-title");
    const head=el("div","nf-head"), title=el("div"), h=el("h1","","Noctify");h.id="nf-title";title.append(h,el("div","nf-muted","WHY NOT? / DEV09"));const x=btn("Закрыть",close);head.append(title,x);panel.append(head,el("h2","","Оформление"));
    const grid=el("div","nf-grid");
    for(const [name,p] of Object.entries(palettes)){
      const b=btn("",()=>change("theme",name));b.dataset.theme=name;const sw=el("div","nf-swatch");sw.style.background="linear-gradient(135deg,"+p[0]+","+p[4]+")";
      for(const height of [12,22,15,27]){const i=el("i");i.style.height=height+"px";i.style.background=p[5];sw.append(i);}
      b.append(sw,el("span","",name));grid.append(b);
    }
    panel.append(grid,el("h2","","Визуальные эффекты"));
    for(const [k,label] of [["glass","Матовое стекло"],["gradient","Градиент фона"],["motion","Плавные анимации"],["glow","Свечение карточек"],["rounded","Скругление карточек"],["art","Фон из обложки трека (эксперимент)"]]){
      const row=el("label","nf-row");const i=el("input");i.type="checkbox";i.dataset.option=k;i.addEventListener("change",()=>change(k,i.checked));row.append(el("span","",label),i);panel.append(row);
    }
    panel.append(el("h2","","Стекло и собственный фон"));
    const upload=el("input");upload.type="file";upload.accept="image/png,image/jpeg,image/webp";upload.hidden=true;upload.addEventListener("change",()=>{const file=upload.files?.[0];upload.value="";importWall(file);});
    const wallRow=el("div","nf-modes");wallRow.append(btn("Выбрать изображение",()=>upload.click()),btn("Удалить фон",()=>{if(importing)return;try{localStorage.removeItem(WALLKEY);wallpaper="";state.custom=false;save();apply();refresh();}catch(e){wallNotice(e.message);}}),upload);
    const info=el("p","nf-muted");info.id="nf-wall-info";const notice=el("p","nf-muted");notice.id="nf-wall-message";notice.setAttribute("role","status");panel.append(wallRow,info,notice);
    const wallToggle=el("label","nf-row"), check=el("input");check.type="checkbox";check.dataset.option="custom";check.addEventListener("change",()=>change("custom",check.checked&&!!wallpaper));wallToggle.append(el("span","","Использовать свой фон"),check);panel.append(wallToggle);
    const fitRow=el("label","nf-row"),fit=el("select");fit.dataset.fit="true";for(const [value,label] of [["cover","Заполнить"],["contain","Вписать"],["100% 100%","Растянуть"]]){const o=el("option","",label);o.value=value;fit.append(o);}fit.addEventListener("change",()=>change("fit",fit.value));fitRow.append(el("span","","Масштабирование"),fit);panel.append(fitRow);
    for(const [k,label,max] of [["opacity","Непрозрачность панелей",100],["blur","Размытие стекла",32],["dim","Затемнение фона",90]]){
      const row=el("label","nf-row"),group=el("div","nf-modes"),i=el("input"),o=el("output");
      i.type="range";i.min="0";i.max=String(max);i.step="1";i.dataset.range=k;i.addEventListener("input",()=>{state[k]=Number(i.value);apply();o.textContent=i.value+(k==="blur"?" px":"%");});i.addEventListener("change",save);group.append(i,o);row.append(el("span","",label),group);panel.append(row);
    }
    panel.append(el("h2","","Производительность"));
    const modes=el("div","nf-modes");
    for(const [v,t] of [["eco","Экономичный"],["balanced","Сбалансированный"],["quality","Качество"]]){const b=btn(t,()=>change("mode",v));b.dataset.mode=v;modes.append(b);}
    panel.append(modes,el("p","nf-muted","Экономичный режим отключает дополнительные эффекты Noctify. Эффекты также приостанавливаются, когда страница скрыта. Сбалансированный режим ограничивает размытие 12 px; режим качества позволяет до 32 px."));
    const foot=el("div","nf-foot");foot.append(el("span","nf-muted","Guardian: проверка при запуске через ярлык Noctify"),btn("Сбросить",()=>{state={...defaults};save();apply();refresh();}));panel.append(foot);
    overlay.append(panel);document.body.append(overlay);refresh();document.addEventListener("keydown",keyHandler,true);x.focus();
  }
  function init(attempt=0){
    const s=window.Spicetify;
    if(!s?.Player||!s?.Topbar?.Button||!document.body){if(attempt<120)setTimeout(()=>init(attempt+1),250);else console.warn("Noctify: Spicetify unavailable");return;}
    if(document.getElementById(css.id))return;
    document.head.append(css,live);load();apply();
    const icon='<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M20.7 14.3A9 9 0 0 1 9.7 3.3 9 9 0 1 0 20.7 14.3Z"/><path d="M17 2l1.2 3.8L22 7l-3.8 1.2L17 12l-1.2-3.8L12 7l3.8-1.2z"/></svg>';
    try{topButton=new s.Topbar.Button("Noctify",icon,open);}catch(e){console.warn("Noctify topbar:",e);const fallback=btn("Noctify",open);fallback.style.cssText="position:fixed;right:20px;top:70px;z-index:10000;background:#171020;color:#eee9fa;padding:8px;border-radius:10px";document.body.append(fallback);}
    try{if(s.Menu?.Item)new s.Menu.Item("Noctify — настройки",false,open).register();}catch(e){console.warn("Noctify menu:",e);}
    s.Player.addEventListener("songchange",updateArt);
    document.addEventListener("visibilitychange",apply);
  }
  init();
})();
