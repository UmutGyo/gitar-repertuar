import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,collection,doc,setDoc,deleteDoc,onSnapshot,writeBatch} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// >>> Firebase konsolundan aldığın ayarları buraya yapıştır <<<
const firebaseConfig={apiKey:"AIzaSyBj6fpdDPWYCHdA8pkayUwVDYM-gHJtqDI",authDomain:"gitar-repertuar.firebaseapp.com",projectId:"gitar-repertuar",appId:"1:68055404844:web:cd3ff91b3c4f0716f1dc89"};

const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);
const $=id=>document.getElementById(id);
const THEMES={ // bg,sec,fg,accent,accent_fg,border,input_bg,item_sel (ThemeManager'dan)
"Dark":["#141418","#1E1E24","#F4F4F8","#00ACC1","#FFFFFF","#3F3F4A","#0B0B0E","#2C2C36"],
"Light":["#F8FAFC","#FFFFFF","#0F172A","#2563EB","#FFFFFF","#CBD5E1","#FFFFFF","#DBEAFE"],
"Tokyo Night":["#1A1B26","#24283B","#C0CAF5","#7AA2F7","#15161E","#565F89","#16161E","#2F3549"],
"Catppuccin Mocha":["#1E1E2E","#28283D","#CDD6F4","#CBA6F7","#11111B","#585B70","#11111B","#313244"],
"Emerald Studio":["#0F1714","#182620","#ECFDF5","#10B981","#062217","#3B6B57","#09100D","#1F352B"],
"Nord":["#2E3440","#3B4252","#ECEFF4","#88C0D0","#1E222A","#616E88","#242933","#434C5E"]};
const TAGS={Sahne:"#00ff00",Prova:"#FF8000",Solo:"#ff0000",Tab:"#00ffff",Ritim:"#0000ff",Arpej:"#ff00ff",Strum:"#ffff00",Riff:"#ff8080"};
const RHY=["4/4","4/4 (A - A - Y - Y - A - Y)","2/4","3/4 (Vals)","6/8","9/8","Arpej (P-I-M-A-M-I)"];
const CAPO=["Yok",...Array.from({length:12},(_,i)=>`${i+1}. Perde`)];
const SYS=new Set(["__calisma_defteri__","__calisma_defteri_yedek__","__calisma_defteri_kayitlar__","__calisma_defteri_aktif__","__akor_kutuphanesi__","__ritim_kutuphanesi__","app_theme","repertuar_font_ayar","last_pdf_export_dir","last_pdf_font_size","last_replace_color","window_layout","dialog_geometries","button_orders"]);

let songs={},cur=null,off=0,speed=3,timer=null,saveT=null,keyMode=false,filters=new Set(),unsub=null;
const ed=$("ed");
let zm=+localStorage.zm||(innerWidth<800?.75:1);const setZ=v=>{zm=Math.round(Math.max(.3,Math.min(2.5,v))*100)/100;ed.style.zoom=zm;localStorage.zm=zm};setZ(zm);
$("zOut").onclick=()=>setZ(zm-.1);$("zIn").onclick=()=>setZ(zm+.1);
let pd=0,pz=1;const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
ed.addEventListener("touchstart",e=>{if(e.touches.length===2){pd=dist(e.touches);pz=zm}},{passive:true});
ed.addEventListener("touchmove",e=>{if(e.touches.length===2&&pd){e.preventDefault();setZ(pz*dist(e.touches)/pd)}},{passive:false});
ed.addEventListener("touchend",e=>{if(e.touches.length<2)pd=0});
ed.addEventListener("wheel",e=>{if(e.ctrlKey){e.preventDefault();setZ(zm+(e.deltaY<0?.05:-.05))}},{passive:false});

// ---- Tema ----
function setTheme(n){const t=THEMES[n]||THEMES.Dark,k=["bg","sec","fg","ac","acf","bd","inp","sel"];k.forEach((x,i)=>document.documentElement.style.setProperty("--"+x,t[i]));localStorage.theme=n;document.documentElement.style.colorScheme=parseInt(t[0].slice(1,3),16)>128?"light":"dark"}
$("theme").innerHTML=Object.keys(THEMES).map(n=>`<option>${n}</option>`).join("");
$("theme").onchange=e=>setTheme(e.target.value);
setTheme(localStorage.theme||"Dark");$("theme").value=localStorage.theme||"Dark";
$("capo").innerHTML=CAPO.map(c=>`<option>${c}</option>`).join("");
$("tags").innerHTML=Object.entries(TAGS).map(([n,c])=>`<button class="tag" data-t="${n}" style="border-color:${c}">${n}</button>`).join("");
$("tagf").innerHTML=Object.entries(TAGS).map(([n,c])=>`<button class="tag" data-f="${n}" style="border-color:${c}">${n}</button>`).join("");

// ---- Giriş / Senkron ----
$("lf").onsubmit=async e=>{e.preventDefault();$("err").textContent="";
 try{await signInWithEmailAndPassword(auth,$("em").value,$("pw").value)}catch(x){$("err").textContent="Giriş başarısız: e-posta/şifre hatalı ya da yetkin yok."}};
$("bOut").onclick=()=>signOut(auth);
onAuthStateChanged(auth,u=>{
 $("login").style.display=u?"none":"flex";$("app").style.display=u?"flex":"none";
 if(unsub){unsub();unsub=null}
 if(u)unsub=onSnapshot(collection(db,"songs"),snap=>{
  snap.docChanges().forEach(c=>{
   if(c.type==="removed"){delete songs[c.doc.id];if(cur===c.doc.id)cur=null,show()}
   else{songs[c.doc.id]=c.doc.data();if(c.doc.id===cur&&document.activeElement!==ed&&!saveT)show(true)}});
  renderList()},e=>alert("Veri okunamadı: "+e.message))});

function queueSave(){clearTimeout(saveT);saveT=setTimeout(async()=>{saveT=null;if(cur)try{await setDoc(doc(db,"songs",cur),songs[cur])}catch(e){alert("Kaydedilemedi: "+e.message)}},800)}
function upd(f,v){if(!cur)return;songs[cur][f]=v;queueSave()}

// ---- Liste ----
const sorted=()=>Object.entries(songs).sort((a,b)=>(a[1].order??0)-(b[1].order??0));
function renderList(){const q=$("q").value.toLowerCase();
 if(!Object.keys(songs).length){$("list").innerHTML='<div class="empty">Henüz şarkı yok.<br>Üstteki <b>JSON Aktar</b> ile eski repertuarını aktar ya da <b>＋</b> ile yeni şarkı ekle.</div>';return}
 $("list").innerHTML=sorted().filter(([,s])=>s.name.toLowerCase().includes(q)&&[...filters].every(f=>(s.tags||[]).includes(f)))
 .map(([id,s])=>`<div class="song ${id===cur?"sel":""}" data-id="${id}"><div>${esc(s.name)}<br><small>${esc(s.kapo||"Yok")} · ${esc(s.ritim||"")}</small></div><div><span class="x" data-r="${id}">✎</span><span class="x" data-d="${id}">🗑</span></div></div>`).join("")}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
$("q").oninput=renderList;
$("list").onclick=async e=>{const t=e.target,id=t.dataset.r||t.dataset.d||t.closest(".song")?.dataset.id;if(!id)return;
 if(t.dataset.r){const n=prompt("Yeni ad:",songs[id].name);if(n&&n.trim()){songs[id].name=n.trim();const p=cur;cur=id;queueSave();cur=p;renderList();if(p===id)show(true)}}
 else if(t.dataset.d){if(confirm(songs[id].name+" silinsin mi?"))await deleteDoc(doc(db,"songs",id))}
 else{cur=id;off=0;show();renderList();$("side").classList.remove("open")}};
$("bAdd").onclick=async()=>{const n=prompt("Şarkı adı:");if(!n||!n.trim())return;const id=crypto.randomUUID();
 const o=Math.max(0,...Object.values(songs).map(s=>s.order??0))+1;
 songs[id]={name:n.trim(),order:o,sozler:"",tab_not:"",kapo:"Yok",ritim:"4/4",tags:[]};
 await setDoc(doc(db,"songs",id),songs[id]);cur=id;show();renderList()};
$("tagf").onclick=e=>{const f=e.target.dataset.f;if(!f)return;filters.has(f)?filters.delete(f):filters.add(f);e.target.classList.toggle("on",filters.has(f));renderList()};
$("bList").onclick=()=>$("side").classList.toggle("open");
$("bTools").onclick=()=>{document.body.classList.toggle("tb");$("bTools").classList.toggle("on")};
document.querySelector("section").addEventListener("click",()=>$("side").classList.remove("open"));

// ---- Şarkı göster ----
function rhyOpts(s){$("capo").innerHTML=[...new Set([...CAPO,s?.kapo].filter(Boolean))].map(c=>`<option>${esc(c)}</option>`).join("");const r=[...new Set([...RHY,s?.ritim].filter(Boolean))];$("rhy").innerHTML=r.map(x=>`<option>${esc(x)}</option>`).join("")}
function show(keep){const s=songs[cur];document.body.classList.toggle("has",!!s);ed.contentEditable=!!s&&!document.body.classList.contains("stage");
 $("title").textContent=s?s.name.toUpperCase():"REPERTUVAR SEÇİN";
 if(!s){ed.innerHTML="";$("tab").value="";return}
 rhyOpts(s);updLineBtn();$("capo").value=s.kapo||"Yok";$("rhy").value=s.ritim||"4/4";
 document.querySelectorAll("#tags button").forEach(b=>{const on=(s.tags||[]).includes(b.dataset.t);b.classList.toggle("on",on);b.style.background=on?TAGS[b.dataset.t]:"";b.style.color=on?"#111":""});
 const h=s.sozler||"";const st=ed.scrollTop;
 if(/<(span|p|br|div|font)\b/i.test(h))ed.innerHTML=h;else ed.textContent=h;
 $("tab").value=s.tab_not||"";if(keep)ed.scrollTop=st;else{ed.scrollTop=0;off=0}
 $("tOff").textContent=off?(off>0?"+":"")+off:""}
ed.oninput=()=>upd("sozler",ed.innerHTML);
ed.onpaste=e=>{e.preventDefault();document.execCommand("insertText",false,e.clipboardData.getData("text/plain"))};
$("tab").oninput=e=>upd("tab_not",e.target.value);
$("capo").onchange=e=>upd("kapo",e.target.value);$("rhy").onchange=e=>upd("ritim",e.target.value);
$("tags").onclick=e=>{const t=e.target.dataset.t;if(!t||!cur)return;const a=new Set(songs[cur].tags||[]);a.has(t)?a.delete(t):a.add(t);upd("tags",[...a]);show(true);renderList()};
$("tools").onclick=e=>{const c=e.target.dataset.c;if(c){ed.focus();document.execCommand("styleWithCSS",false,true);document.execCommand("foreColor",false,c)}};
$("cp").onchange=e=>{ed.focus();document.execCommand("styleWithCSS",false,true);document.execCommand("foreColor",false,e.target.value)};
$("bClr").onclick=()=>{ed.focus();document.execCommand("removeFormat")};

// ---- Transpoze (kırmızı akorlar) ----
const S=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"],EN={Db:"C#",Eb:"D#",Gb:"F#",Ab:"G#",Bb:"A#",Cb:"B",Fb:"E","E#":"F","B#":"C"};
const tr=(r,n)=>{const i=S.indexOf(EN[r]||r);return i<0?r:S[((i+n)%12+12)%12]};
const W=/^([(\[{.,;:|–—-]*)(.*?)([)\]}.,;:|–—-]*)$/,C=/^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/;
function tt(t,n){const w=t.match(W);if(!w||!w[2])return t;const m=w[2].match(C);if(!m)return t;return w[1]+tr(m[1],n)+m[2]+(m[3]?"/"+tr(m[3],n):"")+w[3]}
const isRed=el=>{const m=getComputedStyle(el).color.match(/\d+/g);if(!m)return false;const[r,g,b]=m.map(Number);return r>=130&&r>g*1.5&&r>b*1.5};
function transpose(n){if(!cur||!n)return;const w=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT);let x;
 while(x=w.nextNode()){if(!isRed(x.parentElement))continue;
  x.nodeValue=x.nodeValue.replace(/(\S+)( *)/g,(m,t,sp)=>{const nt=tt(t,n),d=nt.length-t.length;if(!sp)return nt;
   const k=d>0?sp.length-Math.min(d,Math.max(0,sp.length-1)):sp.length-d;return nt+" ".repeat(Math.max(1,k))})}
 off+=n;upd("sozler",ed.innerHTML);$("tOff").textContent=off?(off>0?"+":"")+off:""}
$("tDn").onclick=()=>transpose(-1);$("tUp").onclick=()=>transpose(1);$("tRs").onclick=()=>transpose(-off);

// ---- Otomatik kaydırma / Sahne ----
function setSpeed(v){speed=Math.max(1,Math.min(30,v));$("spd").textContent="⚡"+speed}
function toggleScroll(){if(timer){clearInterval(timer);timer=null;$("bScroll").textContent="⬇️ Kaydır";$("bScroll").classList.remove("on")}
 else{let y=ed.scrollTop;timer=setInterval(()=>{y=Math.max(y,ed.scrollTop)+speed*0.04;ed.scrollTop=y},30);$("bScroll").textContent="⏸️ Durdur";$("bScroll").classList.add("on")}}
$("bScroll").onclick=toggleScroll;$("bSlow").onclick=()=>setSpeed(speed-5<1?1:speed-5);$("bFast").onclick=()=>setSpeed(Math.min(30,speed+5));
function stage(){const on=document.body.classList.toggle("stage");$("bStage").classList.toggle("on",on);ed.contentEditable=!on}
$("bStage").onclick=stage;
function step(d){const l=sorted().map(x=>x[0]);const i=l.indexOf(cur);const n=l[i+d];if(n){cur=n;show();renderList()}}

// ---- Klavye kısayolları (Ctrl+K ile aç/kapa) ----
$("bKey").onclick=()=>{keyMode=!keyMode;$("bKey").classList.toggle("on",keyMode)};
document.addEventListener("keydown",e=>{
 if(e.ctrlKey&&!e.altKey&&!e.shiftKey&&!e.metaKey&&e.key.toLowerCase()==="k"){e.preventDefault();$("bKey").click();return}
 if(!keyMode||e.ctrlKey||e.altKey||e.metaKey||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
 const m={" ":toggleScroll,ArrowUp:()=>step(-1),ArrowDown:()=>step(1),"1":()=>transpose(-1),"2":()=>$("tRs").click(),"3":()=>transpose(1),
  "4":()=>setSpeed(speed-5<1?1:speed-5),"6":()=>setSpeed(Math.min(30,speed+5)),"5":stage,"8":()=>$('tagf').querySelector('[data-f=Sahne]').click(),
  "9":()=>$('tagf').querySelector('[data-f=Prova]').click(),r:()=>{ed.scrollTop=0},R:()=>{ed.scrollTop=0}}[e.key];
 if(m){e.preventDefault();m()}});

// ---- Eski JSON'u içe aktar ----
$("bImp").onclick=()=>$("file").click();
$("file").onchange=async e=>{const f=e.target.files[0];if(!f)return;let j;
 try{j=JSON.parse(await f.text())}catch{return alert("Geçersiz JSON dosyası.")}
 const items=Object.entries(j).filter(([k,v])=>!SYS.has(k)&&v&&typeof v==="object"&&"sozler" in v);
 if(!items.length||!confirm(items.length+" şarkı aktarılsın mı? (Aynı adlı şarkılar tekrar eklenir.)"))return;
 const base=Math.max(0,...Object.values(songs).map(s=>s.order??0));
 for(let i=0;i<items.length;i+=400){const b=writeBatch(db);
  items.slice(i,i+400).forEach(([name,v],k)=>{let h=v.sozler||"";
   if(/<html/i.test(h))h=new DOMParser().parseFromString(h,"text/html").body.innerHTML;
   b.set(doc(collection(db,"songs")),{name,order:base+i+k+1,sozler:h,tab_not:v.tab_not||"",kapo:v.kapo||"Yok",ritim:v.ritim||"4/4",tags:v.tags||[],lineup:v.lineup||[]})});
  await b.commit()}
 alert("Aktarma tamam. Not: akor resimleri (yerel dosya yolları) bu sürümde taşınmadı.");e.target.value=""};

// ---- Yedek / .py ile birleştir ----
const dl=(name,obj)=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,4)],{type:"application/json"}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
const qtSong=(s,old={})=>({sozler:"",tab_not:"",kapo:"Yok",ritim:"4/4",akorlar_not:"",chord_type:"none",chord_data:"",tags:[],lineup:[],...old,
 sozler:s.sozler||"",tab_not:s.tab_not||"",kapo:s.kapo||"Yok",ritim:s.ritim||"4/4",tags:s.tags||[],...(s.lineup&&s.lineup.length?{lineup:s.lineup}:{})});
function webSongs(old={}){const out={};sorted().forEach(([,s])=>{let n=s.name,i=2;while(n in out)n=`${s.name} (${i++})`;out[n]=qtSong(s,old[n])});return out}
$("bBak").onclick=()=>dl(`Gitar_Repertuar_Yedek_${new Date().toISOString().slice(0,10)}.json`,webSongs());
$("bMerge").onclick=()=>$("mfile").click();
$("mfile").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;let old;
 try{old=JSON.parse(await f.text())}catch{return alert("Geçersiz JSON dosyası.")}
 const web=webSongs(old),sys={},only={};
 Object.entries(old).forEach(([k,v])=>{if(SYS.has(k)||!(v&&typeof v==="object"&&"sozler" in v))sys[k]=v;else if(!(k in web))only[k]=v});
 dl("repertuar_data.json",{...sys,...web,...only});
 alert(`Hazır: ${Object.keys(web).length} şarkı web'den alındı, ${Object.keys(only).length} şarkı yalnızca eski dosyada olduğu için korundu.`)};

// ---- Sahne Kadrosu ----
const ICONS=["🎤","🎸","⚡","🎙️","🥁","🎹","🎻","🎷","🎺","🪕","🎧","🔥"];
const DEF_ROLES=[{icon:"🎤",title:"Solist"},{icon:"🎸",title:"Ritim Gitar"},{icon:"⚡",title:"Solo Giren"},{icon:"🎙️",title:"Back Vokal"}];
const PRESETS=[["🎤","Solist"],["🎸","Ritim"],["⚡","Solo"],["🎙️","Back Vokal"],["🥁","Davul"],["🎹","Klavye"],["🎸","Bas"]];
const roleOf=r=>({icon:"🎸",title:"",person:"",cue:"",note:"",...r});
const getLine=s=>(s?.lineup?.length?s.lineup:DEF_ROLES).map(roleOf);
function updLineBtn(){const n=cur?getLine(songs[cur]).filter(r=>r.person.trim()).length:0;$("bLine").textContent="🎭 Sahne Kadrosu"+(n?` (${n})`:"")}
let roles=[];const dlg=$("dlg");
function preview(){$("prev").innerHTML=roles.filter(r=>r.title||r.person||r.note).map(r=>`${r.icon} <b>${esc(r.title)}:</b> ${r.person?`<b>${esc(r.person)}</b>`:"<i style='opacity:.6'>Atanmadı</i>"}${r.cue?` <span style="color:#F59E0B">[${esc(r.cue)}]</span>`:""}${r.note?` — <span style="color:#38BDF8">${esc(r.note)}</span>`:""}`).join("<br>")}
function renderDlg(){
 const people=[...new Set(Object.values(songs).flatMap(s=>getLine(s).map(r=>r.person.trim())).filter(Boolean))];
 $("ppl").innerHTML=people.map(p=>`<option value="${esc(p)}">`).join("");
 dlg.innerHTML=`<div class="dh">🎵 ${esc(songs[cur].name.toUpperCase())} — SAHNE PLANI &amp; ROL DAĞILIMI</div>
 ${roles.map((r,i)=>`<div class="rc" data-i="${i}"><div class="rr"><select data-f="icon">${ICONS.map(x=>`<option${x===r.icon?" selected":""}>${x}</option>`).join("")}</select><input data-f="title" placeholder="Rol (Solist, Ritim...)" value="${esc(r.title)}" style="font-weight:700"><input data-f="person" list="ppl" placeholder="👤 Kim?" value="${esc(r.person)}"><input data-f="cue" placeholder="⏱️ Giriş / Bölüm" value="${esc(r.cue)}"><button data-a="up">▲</button><button data-a="dn">▼</button><button data-a="del">✕</button></div><input data-f="note" placeholder="📝 Özel not (Am pentatonik solo, nakaratta oktav gir...)" value="${esc(r.note)}" style="width:100%;margin-top:6px"></div>`).join("")}
 <div class="bar">Hızlı ekle: ${PRESETS.map(([i,t],k)=>`<button data-p="${k}">${i} ${t}</button>`).join("")}</div>
 <div id="prev"></div>
 <div class="bar"><button data-a="copy">📋 Kişileri diğer şarkılara kopyala</button><button data-a="reset">🔄 Varsayılan</button><span style="flex:1"></span><button data-a="cancel">İptal</button><button class="on" data-a="save">💾 Kaydet</button></div>`;
 preview()}
dlg.addEventListener("input",e=>{const c=e.target.closest(".rc"),f=e.target.dataset.f;if(c&&f){roles[+c.dataset.i][f]=e.target.value;preview()}});
dlg.addEventListener("click",async e=>{const b=e.target.closest("button");if(!b)return;const c=b.closest(".rc"),i=c?+c.dataset.i:-1,a=b.dataset.a;
 if(b.dataset.p!==undefined){const[ic,t]=PRESETS[+b.dataset.p];roles.push(roleOf({icon:ic,title:t}));renderDlg()}
 else if(a==="up"&&i>0){[roles[i-1],roles[i]]=[roles[i],roles[i-1]];renderDlg()}
 else if(a==="dn"&&i>=0&&i<roles.length-1){[roles[i+1],roles[i]]=[roles[i],roles[i+1]];renderDlg()}
 else if(a==="del"){roles.splice(i,1);renderDlg()}
 else if(a==="reset"){roles=DEF_ROLES.map(roleOf);renderDlg()}
 else if(a==="cancel")dlg.close();
 else if(a==="save"){const t=x=>x.trim();upd("lineup",roles.map(r=>({...r,title:t(r.title),person:t(r.person),cue:t(r.cue),note:t(r.note)})).filter(r=>r.title||r.person||r.cue||r.note));updLineBtn();renderList();dlg.close()}
 else if(a==="copy")await copyLine()});
async function copyLine(){
 const src=roles.filter(r=>r.title.trim()||r.person.trim()).map(r=>({icon:r.icon,title:r.title.trim(),person:r.person.trim(),cue:"",note:""}));
 if(!src.some(r=>r.person))return alert("Önce en az bir kişi ata.");
 const t=Object.entries(songs).filter(([id,s])=>id!==cur&&!getLine(s).some(r=>r.person.trim()));
 if(!t.length)return alert("Kişi atanmamış başka şarkı yok.");
 if(!confirm(`${t.length} şarkıya bu kadro yazılsın mı? (Sadece henüz kimse atanmamış şarkılar etkilenir.)`))return;
 for(let i=0;i<t.length;i+=400){const b=writeBatch(db);t.slice(i,i+400).forEach(([id,s])=>{s.lineup=src.map(r=>({...r}));b.set(doc(db,"songs",id),{lineup:s.lineup},{merge:true})});await b.commit()}
 alert("Kopyalandı.")}
$("bLine").onclick=()=>{if(!cur)return;roles=getLine(songs[cur]);renderDlg();dlg.showModal()};
