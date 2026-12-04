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
  const defaults = {theme:"Amethyst",mode:"balanced",motion:true,glow:true,rounded:true,gradient:true,art:false,glass:true,opacity:32,blur:4,dim:25,fit:"cover",custom:false,cardOpacity:25,chromeOpacity:72,palette:null,presets:[],schema:3,leftOpacity:30,rightOpacity:30,lyricsOpacity:15,nativeAlbum:false,nativePlaylist:false,nativeDynamic:false,nativeScroll:false};
  let state={...defaults}, overlay=null, priorFocus=null, topButton=null, wallpaper="", importing=false;
  const WALLKEY="noctify:wallpaper:v1";
  const labels=["Фон","Левая панель","Плеер и верхняя панель","Карточки","Градиент","Акцент","Текст","Вторичный текст","Центральная панель","Правая панель","Страница текста песни"];
  const validColor=v=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v);
  const validPalette=v=>Array.isArray(v)&&[8,11].includes(v.length)&&v.every(validColor);
  const expand=v=>v.length===8?[...v,v[0],v[1],v[0]]:v.slice();
  const palette=()=>expand(state.palette||palettes[state.theme]);
  let background=null, appliedPalette="", appliedImage="", pendingFrame=0;
  const values=new Map();
  const root=document.documentElement;
  const live=document.createElement("style"); live.id="noctify-live-palette";
  const css = document.createElement("style");
  css.id="noctify-dev11-ui";
  css.textContent = [
    ":root{--noct-bg:#100d16;--noct-panel:#171020;--noct-accent:#b48af0;--noct-grad:#30203f;--noct-art:none;--noct-radius:14px;--noct-transition:.18s;--noct-shadow:none}",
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
        for(const k of ["motion","glow","rounded","gradient","art","glass","custom","nativeAlbum","nativePlaylist","nativeDynamic","nativeScroll"])if(typeof v[k]==="boolean")state[k]=v[k];
        for(const [k,max] of [["opacity",100],["blur",32],["dim",90],["cardOpacity",100],["chromeOpacity",100],["leftOpacity",100],["rightOpacity",100],["lyricsOpacity",100]])if(Number.isFinite(v[k]))state[k]=Math.max(0,Math.min(max,Math.round(v[k])));
        if(["cover","contain","100% 100%"].includes(v.fit))state.fit=v.fit;
        if(validPalette(v.palette))state.palette=expand(v.palette);
        if(Array.isArray(v.presets))state.presets=v.presets.filter(p=>p&&typeof p.name==="string"&&validPalette(p.colors)).slice(0,24).map(p=>({name:p.name.slice(0,40),colors:expand(p.colors)}));
        if(v.schema!==3){state.opacity=Math.min(state.opacity,35);state.blur=Math.min(state.blur,4);state.dim=Math.min(state.dim,30);state.leftOpacity=Math.min(state.opacity,35);state.rightOpacity=state.leftOpacity;}
      }
    wallpaper=localStorage.getItem(WALLKEY)||"";if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(wallpaper)||wallpaper.length>1800000){wallpaper="";state.custom=false;}
    }catch(e){console.warn("Noctify settings:",e);}
  }
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){console.warn("Noctify save:",e);}}
  function rgb(h){return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).join(",");}
  function set(k,v){if(values.get(k)===v)return;values.set(k,v);root.style.setProperty(k,v,"important");}
  function attr(k,v){if(root.dataset[k]!==v)root.dataset[k]=v;}
  function schedule(){if(!pendingFrame)pendingFrame=requestAnimationFrame(()=>{pendingFrame=0;apply();});}
  function updateGlass(){
    attr("noctifyGlass",String(state.glass));attr("noctifyWallpaper",String(state.custom&&!!wallpaper));
    const p=palette(),alpha=state.opacity/100;
    set("--nf-glass","rgba("+rgb(p[8])+","+alpha+")");
    set("--nf-left","rgba("+rgb(p[1])+","+state.leftOpacity/100+")");
    set("--nf-right","rgba("+rgb(p[9])+","+state.rightOpacity/100+")");
    set("--nf-lyrics","rgba("+rgb(p[10])+","+state.lyricsOpacity/100+")");
    set("--nf-center-solid",p[8]);set("--nf-right-solid",p[9]);set("--nf-lyrics-solid",p[10]);
    set("--nf-glass-side","rgba("+rgb(p[1])+","+alpha+")");
    set("--nf-glass-card","rgba("+rgb(p[3])+","+state.cardOpacity/100+")");
    set("--nf-glass-chrome","rgba("+rgb(p[2])+","+Math.max(.45,state.chromeOpacity/100)+")");
    const blur=state.glass&&state.mode!=="eco"&&!document.hidden?(state.mode==="balanced"?Math.min(4,state.blur):state.blur):0;
    set("--nf-wall-filter",blur?"blur("+blur+"px)":"none");
    set("--nf-wall-scale",blur?"1.06":"1");
    set("--nf-dim",String(state.dim/100));set("--nf-fit",state.fit);
    attr("noctifyMode",state.mode);attr("noctifyHidden",String(document.hidden));
  }
  function updateArt(){
    let image="none";
    if(state.custom&&wallpaper)image='url("'+wallpaper+'")';
    else if(state.art&&state.mode!=="eco"&&!document.hidden){
      const m=window.Spicetify?.Player?.data?.item?.metadata;
      let u=m?.image_xlarge_url||m?.image_large_url||m?.image_url;
      if(typeof u==="string"){
        if(/^spotify:image:[a-f0-9]+$/i.test(u))u="https://i.scdn.co/image/"+u.split(":").pop();
        try{const url=new URL(u);if(url.protocol==="https:"&&url.hostname==="i.scdn.co"&&/^[a-zA-Z0-9/_-]+$/.test(url.pathname))image='url("'+url.origin+url.pathname+'")';}catch{}
      }
    }
    if(background&&appliedImage!==image){background.style.backgroundImage=image;appliedImage=image;}
    set("--nf-cinema-image",image);
    attr("noctifyHasImage",String(image!=="none"));
  }
  function apply(){
    const [bg,side,bar,card,grad,accent,fg,muted]=palette();
    const colors={main:bg,sidebar:side,player:bar,card,shadow:side,"selected-row":accent,button:accent,"button-active":accent,"button-disabled":grad,"tab-active":grad,notification:grad,"notification-error":"#b54b72",misc:muted,text:fg,subtext:muted};
    for(const [k,v] of Object.entries(colors)){set("--spice-"+k,v);set("--spice-rgb-"+k,rgb(v));}
    set("--noct-bg",bg);set("--noct-panel",bar);set("--noct-accent",accent);
    set("--noct-side",side);set("--noct-card",card);set("--noct-fg",fg);set("--noct-muted",muted);
    const vars=Object.entries(colors).map(([k,v])=>"--spice-"+k+":"+v+"!important;--spice-rgb-"+k+":"+rgb(v)+"!important;").join("");
    const paletteKey=palette().join(",");
    if(appliedPalette!==paletteKey){appliedPalette=paletteKey;live.textContent="html,body,#main,.Root,.encore-dark-theme,.encore-dark-theme .encore-base-set,.encore-dark-theme .encore-bright-accent-set{"+vars+"--background-base:"+bg+"!important;--background-highlight:"+card+"!important;--background-elevated-base:"+card+"!important;--background-elevated-highlight:"+grad+"!important;--text-base:"+fg+"!important;--text-subdued:"+muted+"!important;--text-bright-accent:"+accent+"!important;--essential-bright-accent:"+accent+"!important;}";}
    attr("noctifyTheme",state.theme);
    set("--noct-grad",state.gradient?grad:bg);
    set("--noct-radius",state.rounded?"14px":"0px");
    set("--noct-transition",state.motion&&state.mode!=="eco"&&!document.hidden?".18s":"0s");
    set("--noct-shadow",state.glow&&state.mode==="quality"&&!document.hidden?"0 4px 16px "+accent+"33":"none");
    updateGlass();updateArt();updateNativeGradients();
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
    for(const i of overlay.querySelectorAll("[data-color]")){i.value=palette()[Number(i.dataset.color)];const h=i.parentElement.querySelector("input[data-hex]");if(h&&h!==document.activeElement)h.value=i.value.toUpperCase();}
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
      ctx.fillStyle=palette()[0];ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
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
    const head=el("div","nf-head"), title=el("div"), h=el("h1","","Noctify");h.id="nf-title";title.append(h,el("div","nf-muted","WHY NOT? / DEV12"));const x=btn("Закрыть",close);head.append(title,x);panel.append(head,el("h2","","Палитра цветов"));
    for(const [index,label] of labels.entries()){
      const row=el("label","nf-row"), group=el("div","nf-modes"),picker=el("input"),hex=el("input");
      picker.type="color";picker.dataset.color=String(index);picker.setAttribute("aria-label",label);
      hex.type="text";hex.maxLength=7;hex.size=8;hex.dataset.hex=String(index);hex.setAttribute("aria-label",label+" HEX");
      const update=v=>{const colors=palette().slice();colors[index]=v;state.palette=colors;};
      picker.addEventListener("input",()=>{update(picker.value);hex.value=picker.value.toUpperCase();schedule();});
      picker.addEventListener("change",save);
      hex.addEventListener("change",()=>{let v=hex.value.trim();if(!v.startsWith("#"))v="#"+v;if(validColor(v)){update(v.toLowerCase());save();apply();}hex.value=palette()[index].toUpperCase();picker.value=palette()[index];});
      hex.value=palette()[index].toUpperCase();group.append(picker,hex);row.append(el("span","",label),group);panel.append(row);
    }
    panel.append(el("h2","","Шаблоны и сохранённые палитры"));
    const choose=el("select"), nameInput=el("input");nameInput.type="text";nameInput.maxLength=40;nameInput.placeholder="Название палитры";
    function fillChoices(){choose.replaceChildren();for(const n of Object.keys(palettes)){const o=el("option","",n);o.value="b:"+n;choose.append(o);}state.presets.forEach((p,i)=>{const o=el("option","","★ "+p.name);o.value="u:"+i;choose.append(o);});}
    fillChoices();
    const presetsRow=el("div","nf-modes");
    presetsRow.append(choose,btn("Применить",()=>{const v=choose.value;if(v.startsWith("b:")){state.theme=v.slice(2);state.palette=null;}else{const p=state.presets[Number(v.slice(2))];if(p)state.palette=p.colors.slice();}save();apply();refresh();}),btn("Удалить",()=>{if(!choose.value.startsWith("u:"))return;state.presets=state.presets.filter((_,i)=>i!==Number(choose.value.slice(2)));save();fillChoices();}));
    const saveRow=el("div","nf-modes");saveRow.append(nameInput,btn("Сохранить палитру",()=>{const name=nameInput.value.trim();if(!name)return;const p={name,colors:palette().slice()};const index=state.presets.findIndex(x=>x.name===name);if(index>=0)state.presets[index]=p;else if(state.presets.length<24)state.presets.push(p);else{wallNotice("Лимит: 24 палитры");return;}save();fillChoices();choose.value="u:"+state.presets.findIndex(x=>x.name===name);nameInput.value="";}));
    panel.append(presetsRow,saveRow,el("h2","","Визуальные эффекты"));
    for(const [k,label] of [["glass","Матовое стекло"],["gradient","Градиент фона"],["motion","Плавные анимации"],["glow","Свечение карточек"],["rounded","Скругление карточек"],["art","Фон из обложки трека (эксперимент)"]]){
      const row=el("label","nf-row");const i=el("input");i.type="checkbox";i.dataset.option=k;i.addEventListener("change",()=>change(k,i.checked));row.append(el("span","",label),i);panel.append(row);
    }
    panel.append(el("h2","","Оформление Spotify"));
    panel.append(el("p","nf-muted","Эти переключатели управляют оригинальными цветовыми подложками Spotify, отдельно от градиента Noctify. Все выключены по умолчанию."));
    for(const [k,label] of [["nativeAlbum","Цветной градиент альбомов"],["nativePlaylist","Цветной градиент плейлистов"],["nativeDynamic","Динамические цвета на остальных страницах"],["nativeScroll","Затемнение при прокрутке"]]){
      const row=el("label","nf-row"),i=el("input");i.type="checkbox";i.dataset.option=k;i.addEventListener("change",()=>change(k,i.checked));row.append(el("span","",label),i);panel.append(row);
    }
    panel.append(el("h2","","Стекло и собственный фон"));
    const upload=el("input");upload.type="file";upload.accept="image/png,image/jpeg,image/webp";upload.hidden=true;upload.addEventListener("change",()=>{const file=upload.files?.[0];upload.value="";importWall(file);});
    const wallRow=el("div","nf-modes");wallRow.append(btn("Выбрать изображение",()=>upload.click()),btn("Удалить фон",()=>{if(importing)return;try{localStorage.removeItem(WALLKEY);wallpaper="";state.custom=false;save();apply();refresh();}catch(e){wallNotice(e.message);}}),upload);
    const info=el("p","nf-muted");info.id="nf-wall-info";const notice=el("p","nf-muted");notice.id="nf-wall-message";notice.setAttribute("role","status");panel.append(wallRow,info,notice);
    const wallToggle=el("label","nf-row"), check=el("input");check.type="checkbox";check.dataset.option="custom";check.addEventListener("change",()=>change("custom",check.checked&&!!wallpaper));wallToggle.append(el("span","","Использовать свой фон"),check);panel.append(wallToggle);
    const fitRow=el("label","nf-row"),fit=el("select");fit.dataset.fit="true";for(const [value,label] of [["cover","Заполнить"],["contain","Вписать"],["100% 100%","Растянуть"]]){const o=el("option","",label);o.value=value;fit.append(o);}fit.addEventListener("change",()=>change("fit",fit.value));fitRow.append(el("span","","Масштабирование"),fit);panel.append(fitRow);
    for(const [k,label,max] of [["opacity","Непрозрачность центра",100],["leftOpacity","Непрозрачность левой панели",100],["rightOpacity","Непрозрачность правой панели",100],["lyricsOpacity","Непрозрачность текста песни (фон)",100],["cardOpacity","Непрозрачность карточек",100],["chromeOpacity","Непрозрачность плеера и шапки",100],["blur","Размытие общего фона",32],["dim","Затемнение фона",90]]){
      const row=el("label","nf-row"),group=el("div","nf-modes"),i=el("input"),o=el("output");
      i.type="range";i.min=k==="chromeOpacity"?"45":"0";i.max=String(max);i.step="1";i.dataset.range=k;i.addEventListener("input",()=>{state[k]=Number(i.value);schedule();o.textContent=i.value+(k==="blur"?" px":"%");});i.addEventListener("change",save);group.append(i,o);row.append(el("span","",label),group);panel.append(row);
    }
    panel.append(el("h2","","Производительность"));
    const modes=el("div","nf-modes");
    for(const [v,t] of [["eco","Экономичный"],["balanced","Сбалансированный"],["quality","Качество"]]){const b=btn(t,()=>change("mode",v));b.dataset.mode=v;modes.append(b);}
    panel.append(modes,el("p","nf-muted","Экономичный режим отключает дополнительные эффекты Noctify. Эффекты также приостанавливаются, когда страница скрыта. Сбалансированный режим размывает только общий фон (до 4 px), без размытия каждой панели. Экономичный — без фильтра; качество — до 32 px и свечение."));
    const foot=el("div","nf-foot");foot.append(el("span","nf-muted","Guardian: проверка при запуске через ярлык Noctify"),btn("Сбросить",()=>{state={...defaults,presets:state.presets};save();apply();refresh();}));panel.append(foot,btn("Скачать диагностику Cinema",exportCinema));
    overlay.append(panel);document.body.append(overlay);refresh();document.addEventListener("keydown",keyHandler,true);x.focus();
  }
  const lyricSelector='.lyrics-lyricsContainer-LyricsContainer,.lyrics-lyrics-container,.lyrics-lyricsContainer-LyricsBackground,[data-testid="lyrics-page"],[data-testid="lyrics-container"],[data-testid="lyrics-content"]';
  let routeTimer=0;
  function updateNativeGradients(){
    const path=window.Spicetify?.Platform?.History?.location?.pathname||location.pathname||"";
    const main=document.querySelector(".Root__main-view");
    const type=/^\/album(?:\/|$)/i.test(path)?"album":/^\/(?:playlist|collection\/tracks)(?:\/|$)/i.test(path)?"playlist":main?.querySelector('[data-testid="album-page"]')?"album":main?.querySelector('[data-testid="playlist-page"]')?"playlist":"other";
    attr("nfNativeGradient",String(type==="album"?state.nativeAlbum:type==="playlist"?state.nativePlaylist:state.nativeDynamic));
    attr("nfNativeScroll",String(state.nativeScroll));
  }
  function detectPage(){
    updateNativeGradients();
    const pathname=window.Spicetify?.Platform?.History?.location?.pathname||"";
    const main=document.querySelector(".Root__main-view");
    const isLyrics=/\/lyrics(?:\/|$)/i.test(pathname)||!!main?.querySelector(lyricSelector);
    attr("noctifyLyrics",String(isLyrics));
  }
  function routeChanged(){
    clearTimeout(routeTimer);detectPage();bindCinema();
    routeTimer=setTimeout(()=>{detectPage();bindCinema();},450);
  }
  // Track cinema mount and structural changes, not individual synchronized lines.
  let cinema=null, cinemaFrame=0, cinemaObserver=null, shellObserver=null;
  const cinemaSelector='.Root__cinema-view,.main-lyricsCinema-container';
  const excludedCinema='button,[role="button"],[role="toolbar"],[data-testid="lyrics-npv-section"],.lyrics-lyricsContent-lyric,[data-testid="lyrics-line"],video,canvas';
  // Inspect only the cinema surface. No track text, account data or image URLs in reports.
  const cinemaReports=[];
  let settleTimers=[], observedShells=new Set();
  function cinemaSnapshot(reason){
    if(!cinema?.isConnected)return;
    const rect=cinema.getBoundingClientRect();if(rect.width<100||rect.height<100)return;
    const stack=new Set([cinema]);
    for(const x of [.12,.5,.88])for(const y of [.18,.5,.82])for(const n of document.elementsFromPoint(rect.left+rect.width*x,rect.top+rect.height*y))if(cinema.contains(n))stack.add(n);
    const layers=Array.from(stack).slice(0,45).map(n=>{const c=getComputedStyle(n),b=getComputedStyle(n,'::before'),a=getComputedStyle(n,'::after'),r=n.getBoundingClientRect();return {tag:n.tagName,classes:Array.from(n.classList).slice(0,8),testId:n.getAttribute('data-testid'),box:[Math.round(r.width),Math.round(r.height)],bg:c.backgroundColor,image:c.backgroundImage!=='none',before:b.backgroundColor,after:a.backgroundColor,transition:c.transitionProperty,marked:n.hasAttribute('data-nf-cinema-shell')};});
    cinemaReports.push({reason,at:new Date().toISOString(),wallpaper:!!(state.custom&&wallpaper),glass:state.glass,lyricsOpacity:state.lyricsOpacity,dim:state.dim,layers});if(cinemaReports.length>8)cinemaReports.shift();
  }
  function exportCinema(){
    cinemaSnapshot('manual');const blob=new Blob([JSON.stringify({version:'DEV12',snapshots:cinemaReports},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='Noctify-Cinema-Diagnostics.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function scanCinema(reason){
    cinemaFrame=0;if(!cinema?.isConnected||!state.glass)return;
    const bounds=cinema.getBoundingClientRect();if(bounds.width<100||bounds.height<100)return;
    const candidates=new Set();
    const consider=n=>{if(n===cinema||!cinema.contains(n)||!n.matches('div,section,main,article')||n.closest(excludedCinema))return;const r=n.getBoundingClientRect();if(r.width>=bounds.width*.55&&r.height>=bounds.height*.35)candidates.add(n);};
    for(const x of [.12,.5,.88])for(const y of [.15,.5,.85])for(const n of document.elementsFromPoint(bounds.left+bounds.width*x,bounds.top+bounds.height*y))for(let p=n;p&&p!==cinema&&cinema.contains(p);p=p.parentElement)consider(p);
    // Include pointer-events:none backgrounds, even before any lyric lines exist.
    const q=Array.from(cinema.children).map(n=>[n,1]);for(let i=0;i<q.length&&i<180;i++){const [n,d]=q[i];consider(n);if(d<8&&!n.matches(excludedCinema))for(const ch of n.children)q.push([ch,d+1]);}
    for(const n of candidates){if(!n.hasAttribute('data-nf-cinema-shell'))n.setAttribute('data-nf-cinema-shell','');if(!observedShells.has(n)){observedShells.add(n);styleObserver.observe(n,{attributes:true,attributeFilter:['style','class']});}}
    if(reason)cinemaSnapshot(reason);
  }
  let styleObserver=new MutationObserver(()=>scheduleCinema());
  function scheduleCinema(){if(!cinemaFrame)cinemaFrame=requestAnimationFrame(()=>scanCinema());}
  function settleCinema(){for(const t of settleTimers)clearTimeout(t);settleTimers=[];if(!cinema)return;cinemaSnapshot('mount-before');scanCinema('mount-after');for(const ms of [120,600,1800])settleTimers.push(setTimeout(()=>scanCinema('settle-'+ms),ms));}
  function bindCinema(){
    const next=document.querySelector('.Root__cinema-view')||document.querySelector('.main-lyricsCinema-container');
    if(next!==cinema){
      cinemaObserver?.disconnect();styleObserver.disconnect();observedShells.clear();for(const t of settleTimers)clearTimeout(t);settleTimers=[];cinema=next;
      if(cinema){
        cinemaObserver=new MutationObserver(records=>{
          for(const m of records){
            let n=m.target, depth=0;
            while(n&&n!==cinema&&depth<=5){if(n.matches?.(excludedCinema))break;n=n.parentElement;depth++;}
            if(n===cinema&&depth<=5&&Array.from(m.addedNodes).some(x=>x.nodeType===1&&!x.matches(excludedCinema))){scheduleCinema();break;}
          }
        });
        cinemaObserver.observe(cinema,{childList:true,subtree:true});
        settleCinema();
      }
    }
    if(cinema)scheduleCinema();
  }
  function watchCinema(){
    shellObserver=new MutationObserver(records=>{
      if(cinema?.isConnected)return;
      if(cinema){bindCinema();return;}
      for(const m of records)for(const n of m.addedNodes){
        if(n.nodeType===1&&(n.matches(cinemaSelector)||n.querySelector(cinemaSelector))){bindCinema();return;}
      }
    });
    shellObserver.observe(document.getElementById('main')||document.body,{childList:true,subtree:true});
    bindCinema();
  }
  function init(attempt=0){
    const s=window.Spicetify;
    if(!s?.Player||!s?.Topbar?.Button||!document.body){if(attempt<120)setTimeout(()=>init(attempt+1),250);else console.warn("Noctify: Spicetify unavailable");return;}
    if(document.getElementById(css.id))return;
    document.head.append(css,live);background=el("div");background.id="noctify-wall-layer";background.setAttribute("aria-hidden","true");document.body.prepend(background);load();state.chromeOpacity=Math.max(45,state.chromeOpacity);save();apply();
    const icon='<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M20.7 14.3A9 9 0 0 1 9.7 3.3 9 9 0 1 0 20.7 14.3Z"/><path d="M17 2l1.2 3.8L22 7l-3.8 1.2L17 12l-1.2-3.8L12 7l3.8-1.2z"/></svg>';
    try{topButton=new s.Topbar.Button("Noctify",icon,open);}catch(e){console.warn("Noctify topbar:",e);const fallback=btn("Noctify",open);fallback.style.cssText="position:fixed;right:20px;top:70px;z-index:10000;background:#171020;color:#eee9fa;padding:8px;border-radius:10px";document.body.append(fallback);}
    try{if(s.Menu?.Item)new s.Menu.Item("Noctify — настройки",false,open).register();}catch(e){console.warn("Noctify menu:",e);}
    s.Player.addEventListener("songchange",()=>{updateArt();routeChanged();});
    try{s.Platform?.History?.listen(routeChanged);}catch(e){console.warn("Noctify navigation",e);}
    watchCinema();routeChanged();
    document.addEventListener("visibilitychange",apply);
  }
  init();
})();
