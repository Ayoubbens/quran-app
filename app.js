const surahs = [
  [87,"الأعلى",19],[88,"الغاشية",26],[89,"الفجر",30],[90,"البلد",20],
  [91,"الشمس",15],[92,"الليل",21],[93,"الضحى",11],[94,"الشرح",8],
  [95,"التين",8],[96,"العلق",19],[97,"القدر",5],[98,"البينة",8],
  [99,"الزلزلة",8],[100,"العاديات",11],[101,"القارعة",11],[102,"التكاثر",8],
  [103,"العصر",3],[104,"الهمزة",9],[105,"الفيل",5],[106,"قريش",4],
  [107,"الماعون",7],[108,"الكوثر",3],[109,"الكافرون",6],[110,"النصر",3],
  [111,"المسد",5],[112,"الإخلاص",4],[113,"الفلق",5],[114,"الناس",6]
];
const QURAN_API = "https://api.alquran.cloud/v1";
const AUDIO_API = "https://api.mp3quran.net/v4";
const DOWNLOAD_CACHE = "quran-audio-downloads-v1";
const reciterTargets = [
  {key:"maher",label:"ماهر المعيقلي",queries:["ماهر المعيقلي","Maher Al Muaiqly","Maher Al-Muaiqly"]},
  {key:"sudais",label:"عبد الرحمن السديس",queries:["عبد الرحمن السديس","Abdurrahman As Sudais","Sudais"]},
  {key:"ajmi",label:"أحمد العجمي",queries:["أحمد العجمي","Ahmed Al Ajmi","Al-Ajmi"]}
];
const screens = [...document.querySelectorAll(".screen")];
let currentScreen="homeScreen", navigationStack=["homeScreen"], currentSurah=surahs[0];
let fontSize=Number(localStorage.getItem("quranFontSize")||32);
let mushafMode=localStorage.getItem("quranMode")!=="ayah";
let darkMode=localStorage.getItem("quranTheme")==="dark";
let activeRecitations=[];
let selectedAudio=null;

function showScreen(id, {replace=false}={}){
  if(!screens.some(s=>s.id===id)) return;
  if(id!==currentScreen){
    if(replace) navigationStack[navigationStack.length-1]=id;
    else navigationStack.push(id);
  }
  currentScreen=id;
  screens.forEach(s=>s.classList.toggle("active",s.id===id));
  window.scrollTo({top:0,behavior:"smooth"});
  if(id==="downloadsScreen")renderDownloads();
}
function goBack(){
  if(navigationStack.length>1) navigationStack.pop();
  const id=navigationStack[navigationStack.length-1]||"homeScreen";
  showScreen(id,{replace:true});
}
function updateTheme(){document.body.classList.toggle("dark",darkMode);localStorage.setItem("quranTheme",darkMode?"dark":"light");}
function updateFont(){fontSize=Math.max(24,Math.min(64,fontSize));localStorage.setItem("quranFontSize",String(fontSize));document.getElementById("fontValue").textContent=fontSize;document.getElementById("settingsFontValue").textContent=fontSize;document.getElementById("readerContent").style.setProperty("--ayah-size",fontSize+"px");}
function updateMode(){const label=mushafMode?"وضع المصحف":"وضع الآيات";document.getElementById("readerMode").textContent=label;document.getElementById("settingsMode").textContent=label;localStorage.setItem("quranMode",mushafMode?"mushaf":"ayah");document.getElementById("readerContent").classList.toggle("mushaf-mode",mushafMode);}
function fillSurahLists(){const list=document.getElementById("readingSurahList"),select=document.getElementById("audioSurahSelect");surahs.forEach(([number,name,count])=>{const b=document.createElement("button");b.className="surah-item";b.innerHTML=`<span class="surah-number">${number}</span><span class="surah-name">${name}</span><span class="surah-count">${count} آيات</span>`;b.addEventListener("click",()=>openReader([number,name,count]));list.appendChild(b);const o=document.createElement("option");o.value=number;o.textContent=`${name} — ${count} آيات`;select.appendChild(o);});}
function showReaderMessage(message,isError=false){const c=document.getElementById("readerContent");c.innerHTML=`<div class="${isError?"reader-error":"reader-loading"}">${message}</div>`;}
async function openReader(surah){currentSurah=surah;document.getElementById("readerTitle").textContent=surah[1];document.getElementById("readerStatus").textContent="جارٍ تحميل النص القرآني...";showReaderMessage("جارٍ تحميل الآيات من مصدر النص...");showScreen("readerScreen");try{const res=await fetch(`${QURAN_API}/surah/${surah[0]}/quran-uthmani`);if(!res.ok)throw new Error(`HTTP ${res.status}`);const json=await res.json();const ayahs=json?.data?.ayahs;if(!Array.isArray(ayahs)||ayahs.length!==surah[2])throw new Error("عدد الآيات المستلم لا يطابق العدد المعتمد لهذه السورة.");renderAyahs(ayahs);document.getElementById("readerStatus").textContent=`${surah[2]} آيات • النص العثماني`;}catch(err){showReaderMessage("تعذّر تحميل النص الآن. تحقق من اتصال الإنترنت ثم أعد فتح السورة. لن نعرض نصًا بديلًا غير موثّق.",true);document.getElementById("readerStatus").textContent="تعذّر تحميل النص";}}
function renderAyahs(ayahs){const c=document.getElementById("readerContent");c.innerHTML="";c.classList.toggle("mushaf-mode",mushafMode);ayahs.forEach(a=>{const el=document.createElement("span");el.className="ayah-line";el.style.display=mushafMode?"inline":"block";const text=document.createTextNode(a.text+" ");const marker=document.createElement("span");marker.className="ayah-marker";marker.textContent=`۞ ${a.numberInSurah}`;el.append(text,marker);c.appendChild(el);});updateFont();}
function rerenderMode(){if(currentScreen==="readerScreen"){const nodes=[...document.querySelectorAll(".ayah-line")];document.getElementById("readerContent").classList.toggle("mushaf-mode",mushafMode);nodes.forEach(n=>n.style.display=mushafMode?"inline":"block");}}
async function apiGet(url){const r=await fetch(url,{headers:{Accept:"application/json"}});if(!r.ok){let body={};try{body=await r.json();}catch{}throw new Error(body?.error?.message||`HTTP ${r.status}`);}return r.json();}
function normalizeArabic(s){return (s||"").toLowerCase().normalize("NFD").replace(/[\u064B-\u065F\u0670\u0640]/g,"").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/[^\p{L}\p{N}]/gu,"");}
async function findReciter(target){for(const q of target.queries){try{const j=await apiGet(`${AUDIO_API}/reciters?q=${encodeURIComponent(q)}&locale=ar&limit=30`);const arr=j.data||[];const want=normalizeArabic(q);let hit=arr.find(x=>{const names=[x.name,x.name_latin].map(normalizeArabic);return names.some(n=>n&& (n===want||n.includes(want)||want.includes(n)));});if(hit)return hit;}catch(e){console.warn("Reciter search failed",q,e);}}return null;}
async function loadReciters(){const select=document.getElementById("reciterSelect"),status=document.getElementById("audioStatus");select.innerHTML="<option value=''>جارٍ تحميل القرّاء...</option>";status.textContent="جارٍ الاتصال بفهرس التلاوات...";const results=await Promise.all(reciterTargets.map(async target=>{const person=await findReciter(target);if(!person)return {...target,available:false};try{const j=await apiGet(`${AUDIO_API}/recitations?reciter=${encodeURIComponent(person.code)}&all=true&locale=ar`);const recs=j.data||[];const rec=recs.find(x=>(x.style==="murattal"||!x.style)&&(!x.riwayahs||x.riwayahs.some(r=>r.code==="hafs_an_asim"))&&x.coverage?.surahs?.includes(87))||recs.find(x=>x.coverage?.surahs?.includes(87));if(!rec)return {...target,available:false};return {...target,available:true,person,rec};}catch(e){return {...target,available:false};}}));activeRecitations=results;select.innerHTML="";results.forEach(r=>{const o=document.createElement("option");o.value=r.available?r.rec.code:"";o.textContent=r.label+(r.available?"":" — غير متاح حاليًا");o.disabled=!r.available;select.appendChild(o);});const first=results.find(r=>r.available);if(first){select.value=first.rec.code;selectedAudio=first;status.textContent="تم تحميل قائمة القرّاء. اختر السورة ثم شغّل التلاوة.";updateAudioAvailability();}else{status.textContent="لم نتمكن من جلب القرّاء الآن. جرّب لاحقًا.";}}
function selectedReciter(){const code=document.getElementById("reciterSelect").value;return activeRecitations.find(r=>r.available&&r.rec.code===code)||null;}
function updateAudioAvailability(){const r=selectedReciter(),n=Number(document.getElementById("audioSurahSelect").value);const ready=!!r&&r.rec.coverage?.surahs?.includes(n);document.getElementById("playAudio").disabled=!ready;document.getElementById("downloadAudio").disabled=!ready;document.getElementById("audioTitle").textContent=`${r?.label||"اختر قارئًا"} — ${surahs.find(s=>s[0]===n)?.[1]||"السورة"}`;if(!ready)document.getElementById("audioStatus").textContent="هذه السورة غير متاحة لهذا القارئ في الفهرس.";}
function audioCacheKey(recitationCode, surahNumber){
  return new Request(`${location.origin}/__quran_audio__/${encodeURIComponent(recitationCode)}/${surahNumber}`);
}
function getSurahName(number){return surahs.find(s=>s[0]===Number(number))?.[1]||`سورة ${number}`;}
async function getAudioUrl(reciter, surahNumber){
  const path=reciter.rec.code.split("/").map(encodeURIComponent).join("/");
  const result=await apiGet(`${AUDIO_API}/recitations/${path}/surahs/${surahNumber}`);
  const url=result?.data?.files?.original?.url;
  if(!url)throw new Error("لم يُرجع المصدر رابطًا لهذه السورة.");
  return url;
}
async function playCachedDownload(item){
  const cache=await caches.open(DOWNLOAD_CACHE);
  const response=await cache.match(item.key);
  if(!response)throw new Error("ملف التنزيل غير موجود في ذاكرة التطبيق. احذفه وأعد تنزيله.");
  const blob=await response.blob();
  const objectUrl=URL.createObjectURL(blob);
  const player=document.getElementById("audioPlayer");
  if(player.dataset.objectUrl)URL.revokeObjectURL(player.dataset.objectUrl);
  player.dataset.objectUrl=objectUrl;
  player.src=objectUrl;player.hidden=false;
  await player.play();
}
async function playSelectedAudio(){
  const r=selectedReciter(),n=Number(document.getElementById("audioSurahSelect").value);
  if(!r)return;
  const status=document.getElementById("audioStatus"),player=document.getElementById("audioPlayer");
  const key=audioCacheKey(r.rec.code,n).url;
  const saved=getSavedDownloads().find(x=>x.key===key);
  try{
    if(saved){await playCachedDownload(saved);status.textContent="يتم تشغيل السورة المحمّلة دون إنترنت.";return;}
    status.textContent="جارٍ جلب رابط التلاوة...";
    const url=await getAudioUrl(r,n);player.src=url;player.hidden=false;
    await player.play();status.textContent="يتم تشغيل التلاوة من مصدر MP3Quran.";
  }catch(e){status.textContent="تعذّر تشغيل التلاوة: "+e.message;}
}
function getSavedDownloads(){try{return JSON.parse(localStorage.getItem("quranDownloads")||"[]");}catch{return [];}}
function saveDownloads(items){localStorage.setItem("quranDownloads",JSON.stringify(items));}
async function downloadSelectedAudio(){
  const r=selectedReciter(),n=Number(document.getElementById("audioSurahSelect").value);
  if(!r)return;
  const button=document.getElementById("downloadAudio"),status=document.getElementById("audioStatus");
  const key=audioCacheKey(r.rec.code,n).url;
  if(getSavedDownloads().some(x=>x.key===key)){status.textContent="هذه السورة محمّلة بالفعل. تجدها في قائمة السور المحمّلة.";return;}
  button.disabled=true;button.textContent="جارٍ التنزيل...";status.textContent="جارٍ تجهيز ملف التلاوة...";
  try{
    const audioUrl=await getAudioUrl(r,n);
    const response=await fetch(audioUrl,{mode:"cors"});
    if(!response.ok)throw new Error(`تعذّر تنزيل الملف (HTTP ${response.status}).`);
    let audioBlob;
    if(response.body&&response.body.getReader){
      const reader=response.body.getReader(),chunks=[];
      const total=Number(response.headers.get("content-length"))||0;let received=0;
      while(true){const {done,value}=await reader.read();if(done)break;chunks.push(value);received+=value.byteLength;status.textContent=total?`جارٍ التنزيل... ${Math.min(100,Math.round(received/total*100))}%`:`جارٍ تنزيل التلاوة... ${(received/1048576).toFixed(1)} MB`;}
      audioBlob=new Blob(chunks,{type:response.headers.get("content-type")||"audio/mpeg"});
    }else{audioBlob=await response.blob();}
    if(!audioBlob.size)throw new Error("الملف الصوتي فارغ.");
    const cache=await caches.open(DOWNLOAD_CACHE);
    await cache.put(key,new Response(audioBlob,{headers:{"Content-Type":audioBlob.type||"audio/mpeg","Content-Length":String(audioBlob.size)}}));
    const items=getSavedDownloads();
    items.push({key,surahNumber:n,surahName:getSurahName(n),reciterName:r.label,size:audioBlob.size,downloadedAt:Date.now()});
    saveDownloads(items);
    status.textContent=`اكتمل تنزيل سورة ${getSurahName(n)} (${(audioBlob.size/1048576).toFixed(1)} MB). يمكنك الاستماع إليها دون إنترنت.`;
  }catch(e){
    status.textContent="فشل التنزيل: "+e.message+". قد لا يسمح مصدر الصوت بالتنزيل داخل التطبيق أو قد تحتاج إلى اتصال مستقر.";
  }finally{button.textContent="تنزيل للاستماع دون إنترنت";updateAudioAvailability();}
}
function renderDownloads(){
  const list=document.getElementById("downloadList"),status=document.getElementById("downloadsStatus"),saved=getSavedDownloads();
  list.innerHTML="";
  if(!saved.length){status.textContent="لا توجد سور محمّلة.";list.innerHTML='<div class="empty-state"><span>↓</span><h3>لا توجد سور محمّلة بعد</h3><p>انتقل إلى الاستماع واختر السورة والقارئ ثم اضغط تنزيل.</p></div>';return;}
  status.textContent=`${saved.length} سور محمّلة`;
  saved.forEach(item=>{const row=document.createElement("div");row.className="download-row";
    const info=document.createElement("div");info.className="download-name";
    const name=document.createElement("strong");name.textContent=item.surahName;
    const meta=document.createElement("small");meta.textContent=`${item.reciterName} • ${(item.size/1048576).toFixed(1)} MB`;
    info.append(name,meta);
    const play=document.createElement("button");play.type="button";play.textContent="تشغيل";play.dataset.play=item.key;
    const del=document.createElement("button");del.type="button";del.textContent="حذف";del.dataset.delete=item.key;
    row.append(info,play,del);list.appendChild(row);
  });
}
async function removeDownload(key){
  const cache=await caches.open(DOWNLOAD_CACHE);await cache.delete(key);
  saveDownloads(getSavedDownloads().filter(x=>x.key!==key));renderDownloads();
}
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showScreen(b.dataset.go+"Screen")));
document.querySelectorAll("[data-back]").forEach(b=>b.addEventListener("click",goBack));
document.getElementById("homeButton").addEventListener("click",()=>{navigationStack=["homeScreen"];showScreen("homeScreen",{replace:true});});
window.addEventListener("keydown",e=>{if(e.key==="Escape"&&currentScreen!=="homeScreen")goBack();});
document.getElementById("themeToggle").addEventListener("click",()=>{darkMode=!darkMode;updateTheme();});
document.getElementById("settingsTheme").addEventListener("click",()=>{darkMode=!darkMode;updateTheme();});
document.getElementById("readerMode").addEventListener("click",()=>{mushafMode=!mushafMode;updateMode();rerenderMode();});
document.getElementById("settingsMode").addEventListener("click",()=>{mushafMode=!mushafMode;updateMode();rerenderMode();});
function changeFont(delta){fontSize+=delta;updateFont();}
["fontUp","settingsFontUp"].forEach(id=>document.getElementById(id).addEventListener("click",()=>changeFont(2)));
["fontDown","settingsFontDown"].forEach(id=>document.getElementById(id).addEventListener("click",()=>changeFont(-2)));
document.getElementById("openAbout").addEventListener("click",()=>showScreen("aboutScreen"));
document.getElementById("reciterSelect").addEventListener("change",updateAudioAvailability);
document.getElementById("audioSurahSelect").addEventListener("change",updateAudioAvailability);
document.getElementById("playAudio").addEventListener("click",playSelectedAudio);
document.getElementById("downloadAudio").addEventListener("click",downloadSelectedAudio);
document.getElementById("downloadList").addEventListener("click",async e=>{const p=e.target.closest("[data-play]");if(p){const cache=await caches.open(DOWNLOAD_CACHE),res=await cache.match(p.dataset.play);if(res){const item=getSavedDownloads().find(x=>x.key===p.dataset.play);if(item){try{await playCachedDownload(item);}catch(err){document.getElementById("downloadsStatus").textContent=err.message;}}}}const d=e.target.closest("[data-delete]");if(d)removeDownload(d.dataset.delete);});
fillSurahLists();updateTheme();updateFont();updateMode();loadReciters();
if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(()=>{}));}


// Reader and audio navigation: the surah range is Al-Aʿlā (87) through An-Nās (114).
function moveReaderSurah(step) {
  const index = surahs.findIndex(s => s[0] === currentSurah[0]);
  const nextIndex = Math.max(0, Math.min(surahs.length - 1, index + step));
  if (nextIndex !== index) openReader(surahs[nextIndex]);
}
function moveAudioSurah(step) {
  const select = document.getElementById("audioSurahSelect");
  const index = surahs.findIndex(s => s[0] === Number(select.value));
  const nextIndex = Math.max(0, Math.min(surahs.length - 1, index + step));
  if (nextIndex !== index) {
    select.value = String(surahs[nextIndex][0]);
    select.dispatchEvent(new Event("change"));
  }
}
document.getElementById("previousSurah").addEventListener("click", () => moveReaderSurah(-1));
document.getElementById("nextSurah").addEventListener("click", () => moveReaderSurah(1));
document.getElementById("previousAudioSurah").addEventListener("click", () => moveAudioSurah(-1));
document.getElementById("nextAudioSurah").addEventListener("click", () => moveAudioSurah(1));
let repeatEnabled = false;
const repeatControl = document.getElementById("repeatAudio");
repeatControl.addEventListener("click", () => {
  repeatEnabled = !repeatEnabled;
  document.getElementById("audioPlayer").loop = repeatEnabled;
  repeatControl.textContent = repeatEnabled ? "التكرار: مفعّل" : "التكرار: متوقف";
  repeatControl.setAttribute("aria-pressed", String(repeatEnabled));
});
