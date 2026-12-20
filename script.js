"use strict";
const $=s=>document.querySelector(s), audio=$("#audio"), grid=$("#trackGrid"), searchInput=$("#searchInput"), progress=$("#progress"), volume=$("#volume");
const fallbackCover="https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=600&h=600&fit=crop";
const ui={cover:$("#playerCover"),title:$("#playerTitle"),artist:$("#playerArtist"),like:$("#playerLike"),play:$("#playBtn"),prev:$("#prevBtn"),next:$("#nextBtn"),shuffle:$("#shuffleBtn"),repeat:$("#repeatBtn"),current:$("#currentTime"),duration:$("#duration"),mute:$("#muteBtn"),eq:$("#equalizer"),heading:$("#sectionTitle"),eyebrow:$("#sectionEyebrow"),count:$("#trackCount"),empty:$("#emptyState"),toast:$("#toastContainer")};
function readStore(k,f){try{const v=localStorage.getItem(k);return v===null?f:JSON.parse(v)}catch{return f}}
function writeStore(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function fmt(n){if(!Number.isFinite(n)||n<0)return"00:00";return String(Math.floor(n/60)).padStart(2,"0")+":"+String(Math.floor(n%60)).padStart(2,"0")}
function toast(s){const n=document.createElement("div");n.className="toast";n.textContent=s;ui.toast.append(n);setTimeout(()=>n.remove(),3200)}
function genreFor(s){s=String(s).toLowerCase();if(/jazz|blues|soul/.test(s))return"Jazz";if(/rock|metal|punk/.test(s))return"Rock";if(/electro|synth|techno|house|dance/.test(s))return"Electronic";if(/ambient|soundscape|drone/.test(s))return"Ambient";if(/lo.?fi|hip.?hop|beat/.test(s))return"Lo-Fi";return"Indie"}
function licenseName(s){if(s.includes("publicdomain"))return"Public domain";if(s.includes("by-sa"))return"CC BY-SA";if(s.includes("creativecommons.org/licenses/by/"))return"CC BY";return"Open license"}
async function getJSON(url){
 const r=await fetch(url,{headers:{Accept:"application/json"}});
 if(!r.ok)throw Error("HTTP "+r.status);
 return r.json();
}
function allowedLicense(value){
 const license=String(value||"").toLowerCase();
 if(license.includes("by-nc")||license.includes("by-nd"))return false;
 return license.includes("creativecommons.org/licenses/by/")||
  license.includes("creativecommons.org/licenses/by-sa/")||
  license.includes("creativecommons.org/publicdomain/zero/")||
  license.includes("creativecommons.org/publicdomain/mark/");
}
async function archiveTrack(doc){
 try{
  const data=await getJSON("https://archive.org/metadata/"+encodeURIComponent(doc.identifier));
  const m=data.metadata||{},files=data.files||[];
  const lic=String(m.licenseurl||doc.licenseurl||"");
  if(!allowedLicense(lic))return null;
  const f=files.filter(x=>{const n=String(x.name||"").toLowerCase();return (n.endsWith(".mp3")||n.endsWith(".ogg")||n.endsWith(".oga"))&&Number(x.size||0)>50000})
   .sort((a,b)=>Number(b.size||0)-Number(a.size||0))[0];
  if(!f)return null;
  const artist=Array.isArray(m.creator)?m.creator.join(", "):(m.creator||doc.creator||"Independent artist");
  const title=m.title||doc.title||"Untitled";
  const sub=Array.isArray(m.subject)?m.subject.join(" "):(m.subject||"");
  const parts=String(f.name).split("/").map(encodeURIComponent).join("/");
  return{id:"ia-"+doc.identifier,title:String(title),artist:String(artist),album:"Internet Archive",genre:genreFor(sub+" "+title),duration:Number(f.length)>0?fmt(Number(f.length)):"—",cover:"https://archive.org/services/img/"+encodeURIComponent(doc.identifier),audio:"https://archive.org/download/"+encodeURIComponent(doc.identifier)+"/"+parts,source:"https://archive.org/details/"+encodeURIComponent(doc.identifier),license:lic,licenseName:licenseName(lic)};
 }catch(e){console.warn("Skipping archive item",doc.identifier,e);return null}
}
let tracks=[],favorites=readStore("sonora-favorites",[]),currentTrack=null,currentView="home",selectedGenre="All",query="",shuffle=false,repeat=0,queue=[],queueIndex=0,seeking=false,errorLock=false;
let lastVolume=Number(readStore("sonora-volume",.7));
async function loadTracks(){
 ui.count.textContent="Ищем музыку с открытой лицензией…";
 grid.hidden=true;ui.empty.hidden=true;
 try{
  const q="mediatype:audio AND licenseurl:http*by*";
  const p=new URLSearchParams({q:q,"fl[]":"identifier,title,creator,licenseurl",rows:"80",page:"1",output:"json","sort[]":"downloads desc"});
  const data=await getJSON("https://archive.org/advancedsearch.php?"+p.toString());
  const docs=data.response?.docs||[];
  const results=[];
  for(let i=0;i<docs.length;i+=5){
   const batch=await Promise.all(docs.slice(i,i+5).map(archiveTrack));
   results.push(...batch.filter(Boolean));
   if(results.length>=24)break;
  }
  tracks=results.slice(0,24);
  favorites=favorites.filter(id=>tracks.some(t=>t.id===id));writeStore("sonora-favorites",favorites);
  render();
  if(!tracks.length){
   ui.count.textContent="Музыка пока не найдена";
   ui.empty.hidden=false;grid.hidden=true;
   ui.empty.querySelector("h3").textContent="Каталог временно пуст";
   ui.empty.querySelector("p").textContent="Архив не вернул подходящие аудиозаписи. Обнови страницу немного позже.";
  }else toast("Загружено "+tracks.length+" открытых треков");
 }catch(e){
  console.error("Internet Archive:",e);tracks=[];ui.count.textContent="Источник временно недоступен";grid.innerHTML="";grid.hidden=true;ui.empty.hidden=false;
  ui.empty.querySelector("h3").textContent="Не удалось загрузить каталог";
  ui.empty.querySelector("p").textContent="Internet Archive не ответил. Проверь подключение и обнови страницу.";
 }
}
function visible(){let a=tracks.slice();if(currentView==="favorites")a=a.filter(t=>favorites.includes(t.id));if(selectedGenre!=="All")a=a.filter(t=>t.genre===selectedGenre);if(query){const q=query.toLowerCase();a=a.filter(t=>(t.title+" "+t.artist+" "+t.genre).toLowerCase().includes(q))}return a}
function render(){const list=visible();grid.innerHTML=list.map((t,i)=>'<article class="track-card" style="animation-delay:'+(i*25)+'ms"><div class="card-art"><img src="'+esc(t.cover)+'" alt="'+esc(t.title)+'" loading="lazy" onerror="this.src=\''+fallbackCover+'\'"><button class="card-like '+(favorites.includes(t.id)?"liked":"")+'" data-action="like" data-id="'+esc(t.id)+'" aria-label="Избранное">'+(favorites.includes(t.id)?"♥":"♡")+'</button><button class="card-play '+(currentTrack?.id===t.id&&!audio.paused?"is-playing":"")+'" data-action="play" data-id="'+esc(t.id)+'">'+(currentTrack?.id===t.id&&!audio.paused?"Ⅱ":"▶")+'</button></div><div class="card-info"><h3>'+esc(t.title)+'</h3><p>'+esc(t.artist)+'</p><div class="card-meta"><span>'+esc(t.genre)+' · '+esc(t.licenseName)+'</span><span>'+esc(t.duration)+'</span></div><a class="source-link" href="'+esc(t.source)+'" target="_blank" rel="noopener noreferrer">Источник и лицензия ↗</a></div></article>').join("");
 ui.count.textContent=list.length+" треков";ui.empty.hidden=list.length!==0;grid.hidden=list.length===0}
function navigate(view){currentView=view;selectedGenre="All";const labels={home:["Открытая музыка","STREAM FROM THE OPEN WEB"],search:["Поиск музыки","DISCOVER"],library:["Моя медиатека","YOUR COLLECTION"],favorites:["Избранное","YOUR FAVORITES"]};ui.heading.textContent=labels[view][0];ui.eyebrow.textContent=labels[view][1];$("#hero").hidden=view!=="home";$("#genreSection").hidden=view!=="home";document.querySelectorAll("[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===view));document.querySelectorAll(".genre-chip").forEach(b=>b.classList.toggle("active",b.dataset.genre==="All"));render();if(view==="search")searchInput.focus()}
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.view)));
document.querySelectorAll("[data-genre]").forEach(b=>b.addEventListener("click",()=>{selectedGenre=b.dataset.genre;document.querySelectorAll(".genre-chip").forEach(x=>x.classList.toggle("active",x.dataset.genre===selectedGenre));render()}));
$("#clearGenre").addEventListener("click",()=>{selectedGenre="All";document.querySelectorAll(".genre-chip").forEach(x=>x.classList.toggle("active",x.dataset.genre==="All"));render()});
searchInput.addEventListener("input",e=>{query=e.target.value.trim();render()});
function favorite(id){favorites=favorites.includes(id)?favorites.filter(x=>x!==id):favorites.concat(id);writeStore("sonora-favorites",favorites);render();updatePlayer();toast(favorites.includes(id)?"Добавлено в избранное ♥":"Удалено из избранного")}
grid.addEventListener("click",e=>{const b=e.target.closest("[data-action]");if(!b)return;if(b.dataset.action==="like")favorite(b.dataset.id);else if(currentTrack?.id===b.dataset.id)togglePlayback();else playTrack(b.dataset.id)});
ui.like.addEventListener("click",()=>{if(currentTrack)favorite(currentTrack.id)});
function makeQueue(id){queue=visible();if(!queue.length)queue=tracks.slice();queueIndex=queue.findIndex(t=>t.id===id);if(queueIndex<0){queue=tracks.slice();queueIndex=queue.findIndex(t=>t.id===id)}}
async function playTrack(id,rebuild=true){const t=tracks.find(x=>x.id===id);if(!t)return;if(rebuild)makeQueue(id);currentTrack=t;errorLock=false;audio.pause();audio.src=t.audio;audio.load();updatePlayer();render();try{await audio.play()}catch(e){if(e.name==="NotAllowedError"){toast("Нажми Play, чтобы начать воспроизведение");sync()}else audioError()}}
function togglePlayback(){if(!currentTrack){const t=visible()[0]||tracks[0];if(t)playTrack(t.id);return}if(audio.paused)audio.play().catch(audioError);else audio.pause()}
function sync(){const on=!audio.paused;ui.play.textContent=on?"Ⅱ":"▶";ui.play.setAttribute("aria-label",on?"Пауза":"Воспроизвести");ui.eq.classList.toggle("playing",on);render()}
function next(){if(!queue.length&&tracks.length)makeQueue(currentTrack?.id||tracks[0].id);if(!queue.length)return;if(shuffle&&queue.length>1){let n;do{n=Math.floor(Math.random()*queue.length)}while(n===queueIndex);queueIndex=n}else if(queueIndex<queue.length-1)queueIndex++;else if(repeat===1)queueIndex=0;else{audio.pause();audio.currentTime=0;progress.value=0;return}playTrack(queue[queueIndex].id,false)}
function prev(){if(!currentTrack)return;if(audio.currentTime>3){audio.currentTime=0;return}queueIndex=Math.max(0,queueIndex-1);if(queue[queueIndex])playTrack(queue[queueIndex].id,false)}
ui.play.addEventListener("click",togglePlayback);ui.next.addEventListener("click",next);ui.prev.addEventListener("click",prev);
$("#heroPlay").addEventListener("click",()=>{const t=visible()[0]||tracks[0];if(t)playTrack(t.id)});
ui.shuffle.addEventListener("click",()=>{shuffle=!shuffle;ui.shuffle.classList.toggle("active",shuffle);toast(shuffle?"Перемешивание включено":"Перемешивание выключено")});
ui.repeat.addEventListener("click",()=>{repeat=(repeat+1)%3;ui.repeat.textContent=repeat===2?"↻¹":"↻";ui.repeat.classList.toggle("active",repeat!==0);ui.repeat.setAttribute("aria-label",["Повтор выключен","Повтор плейлиста","Повтор трека"][repeat]);toast(["Повтор выключен","Повтор плейлиста","Повтор трека"][repeat])});
audio.addEventListener("play",sync);audio.addEventListener("pause",sync);audio.addEventListener("ended",()=>{if(repeat===2){audio.currentTime=0;audio.play().catch(audioError)}else next()});
function audioError(){if(errorLock)return;errorLock=true;toast("Поток недоступен. Пропускаем трек…");if(queue.length>1)next();else{audio.pause();sync()}setTimeout(()=>errorLock=false,1600)}
audio.addEventListener("error",()=>{if(currentTrack)audioError()});
function updateProgress(){ui.current.textContent=fmt(audio.currentTime);if(Number.isFinite(audio.duration)){ui.duration.textContent=fmt(audio.duration);if(!seeking)progress.value=audio.currentTime/audio.duration*1000}}
audio.addEventListener("timeupdate",updateProgress);audio.addEventListener("loadedmetadata",updateProgress);
progress.addEventListener("input",()=>{seeking=true;if(Number.isFinite(audio.duration))ui.current.textContent=fmt(progress.value/1000*audio.duration)});
function finishSeek(){if(Number.isFinite(audio.duration))audio.currentTime=progress.value/1000*audio.duration;seeking=false;updateProgress()}
progress.addEventListener("change",finishSeek);progress.addEventListener("pointerup",finishSeek);progress.addEventListener("keyup",e=>{if(e.key.startsWith("Arrow"))finishSeek()});
function volumeIcon(){ui.mute.textContent=audio.muted||audio.volume===0?"×":"◖";ui.mute.setAttribute("aria-label",audio.muted?"Включить звук":"Отключить звук")}
audio.volume=Math.max(0,Math.min(1,lastVolume));volume.value=audio.volume;
volume.addEventListener("input",()=>{audio.volume=Number(volume.value);audio.muted=false;lastVolume=audio.volume;writeStore("sonora-volume",lastVolume);volumeIcon()});
ui.mute.addEventListener("click",()=>{audio.muted=!audio.muted;volumeIcon()});
function updatePlayer(){if(!currentTrack)return;ui.title.textContent=currentTrack.title;ui.artist.textContent=currentTrack.artist;ui.cover.innerHTML='<img src="'+esc(currentTrack.cover)+'" alt="'+esc(currentTrack.title)+'" onerror="this.src=\''+fallbackCover+'\'">';const liked=favorites.includes(currentTrack.id);ui.like.textContent=liked?"♥":"♡";ui.like.classList.toggle("liked",liked);ui.like.setAttribute("aria-label",liked?"Убрать из избранного":"Добавить в избранное");sync()}
document.addEventListener("keydown",e=>{const t=e.target,typing=t instanceof HTMLElement&&(t.isContentEditable||["INPUT","TEXTAREA","SELECT"].includes(t.tagName));if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();searchInput.focus();return}if(typing||e.ctrlKey||e.metaKey||e.altKey)return;switch(e.code){case"Space":e.preventDefault();togglePlayback();break;case"ArrowRight":e.preventDefault();if(Number.isFinite(audio.duration))audio.currentTime=Math.min(audio.duration,audio.currentTime+5);break;case"ArrowLeft":e.preventDefault();audio.currentTime=Math.max(0,audio.currentTime-5);break;case"ArrowUp":e.preventDefault();audio.volume=Math.min(1,audio.volume+.05);volume.value=audio.volume;lastVolume=audio.volume;writeStore("sonora-volume",lastVolume);audio.muted=false;volumeIcon();break;case"ArrowDown":e.preventDefault();audio.volume=Math.max(0,audio.volume-.05);volume.value=audio.volume;lastVolume=audio.volume;writeStore("sonora-volume",lastVolume);volumeIcon();break}});
$("#backBtn").addEventListener("click",()=>navigate("home"));$("#forwardBtn").addEventListener("click",()=>navigate("library"));
function init(){favorites=Array.isArray(favorites)?favorites:[];writeStore("sonora-favorites",favorites);volumeIcon();ui.current.textContent="00:00";ui.duration.textContent="00:00";loadTracks()}init();
