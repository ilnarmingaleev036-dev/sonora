"use strict";

const tracks = [
 {id:1,title:"Night Drive",artist:"Synth Dreams",album:"Neon Nights",genre:"Synthwave",duration:"06:12",cover:"https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=600&h=600&fit=crop",audio:"https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3"},
 {id:2,title:"Midnight City",artist:"Dream Waves",album:"After Dark",genre:"Electronic",duration:"05:42",cover:"https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=600&h=600&fit=crop",audio:"https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3"},
 {id:3,title:"Lost in Space",artist:"Lunar Echo",album:"Cosmos",genre:"Ambient",duration:"04:58",cover:"https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=600&h=600&fit=crop",audio:"https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3"},
 {id:4,title:"Slow Motion",artist:"Cloudy Days",album:"Soft Moments",genre:"Lo-Fi",duration:"04:36",cover:"https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=600&h=600&fit=crop",audio:"https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3"},
 {id:5,title:"Electric Soul",artist:"Voltage",album:"Energy",genre:"Rock",duration:"05:18",cover:"https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee?w=600&h=600&fit=crop",audio:"https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3"},
 {id:6,title:"Blue Horizon",artist:"Ocean Bloom",album:"Deep Blue",genre:"Ambient",duration:"06:05",cover:"https://images.unsplash.com/photo-1500534623283-312aade485b7?w=600&h=600&fit=crop",audio:"https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3"},
 {id:7,title:"Neon Lights",artist:"Retro Future",album:"Digital Dreams",genre:"Synthwave",duration:"05:33",cover:"https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=600&h=600&fit=crop",audio:"https://www.soundhelix.com/examples/mp3/SoundHelix-Song-7.mp3"},
 {id:8,title:"Floating",artist:"Sleep Theory",album:"Dreaming",genre:"Lo-Fi",duration:"04:49",cover:"https://images.unsplash.com/photo-1519681393784-d120267933ba?w=600&h=600&fit=crop",audio:"https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3"},
 {id:9,title:"Deep Motion",artist:"Frequency",album:"Underground",genre:"Electronic",duration:"05:27",cover:"https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&h=600&fit=crop",audio:"https://www.soundhelix.com/examples/mp3/SoundHelix-Song-9.mp3"},
 {id:10,title:"Last Sunset",artist:"Silent Waves",album:"Golden Hour",genre:"Ambient",duration:"04:54",cover:"https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=600&h=600&fit=crop",audio:"https://www.soundhelix.com/examples/mp3/SoundHelix-Song-10.mp3"},
 {id:11,title:"Wild Heart",artist:"The Rebels",album:"Freedom",genre:"Rock",duration:"05:11",cover:"https://images.unsplash.com/photo-1506157786151-b8491531f063?w=600&h=600&fit=crop",audio:"https://www.soundhelix.com/examples/mp3/SoundHelix-Song-11.mp3"},
 {id:12,title:"Digital Rain",artist:"Cyber Dreams",album:"Future",genre:"Electronic",duration:"06:20",cover:"https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=600&h=600&fit=crop",audio:"https://www.soundhelix.com/examples/mp3/SoundHelix-Song-12.mp3"}
];

const $ = s => document.querySelector(s);
const audio = $("#audio"), grid = $("#trackGrid"), searchInput = $("#searchInput");
const progress = $("#progress"), volume = $("#volume");
const ui = {
 cover:$("#playerCover"),title:$("#playerTitle"),artist:$("#playerArtist"),like:$("#playerLike"),
 play:$("#playBtn"),prev:$("#prevBtn"),next:$("#nextBtn"),shuffle:$("#shuffleBtn"),repeat:$("#repeatBtn"),
 current:$("#currentTime"),duration:$("#duration"),mute:$("#muteBtn"),eq:$("#equalizer"),
 heading:$("#sectionTitle"),eyebrow:$("#sectionEyebrow"),count:$("#trackCount"),empty:$("#emptyState"),
 toast:$("#toastContainer")
};

function readStore(key,fallback){try{const v=localStorage.getItem(key);return v===null?fallback:JSON.parse(v)}catch{return fallback}}
function writeStore(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch(error){console.warn("Storage unavailable",error)}}
let favorites = readStore("sonora-favorites",[]).filter(id=>tracks.some(t=>t.id===id));
let currentTrack=null, currentView="home", selectedGenre="All", query="", shuffle=false, repeat=0;
let queue=[], queueIndex=0, seeking=false, lastVolume=Number(readStore("sonora-volume",.7));
audio.volume=Math.max(0,Math.min(1,lastVolume));
volume.value=audio.volume;

function escapeHTML(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function formatTime(seconds){if(!Number.isFinite(seconds)||seconds<0)return"00:00";return String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(Math.floor(seconds%60)).padStart(2,"0")}
function notify(message){const node=document.createElement("div");node.className="toast";node.textContent=message;ui.toast.append(node);setTimeout(()=>node.remove(),3200)}
function getTrack(id){return tracks.find(t=>t.id===Number(id))}
function visibleTracks(){
 let result=[...tracks];
 if(currentView==="favorites")result=result.filter(t=>favorites.includes(t.id));
 if(selectedGenre!=="All")result=result.filter(t=>t.genre===selectedGenre);
 if(query){const q=query.toLocaleLowerCase();result=result.filter(t=>[t.title,t.artist,t.album,t.genre].join(" ").toLocaleLowerCase().includes(q))}
 return result;
}
function render(){
 const list=visibleTracks();
 grid.innerHTML=list.map((t,i)=>{const liked=favorites.includes(t.id),playing=currentTrack?.id===t.id&&!audio.paused;
 return `<article class="track-card" style="animation-delay:${i*30}ms">
 <div class="card-art"><img src="${escapeHTML(t.cover)}" alt="${escapeHTML(t.title)}" loading="lazy">
 <button class="card-like ${liked?"liked":""}" data-action="like" data-id="${t.id}" aria-label="Избранное">${liked?"♥":"♡"}</button>
 <button class="card-play ${playing?"is-playing":""}" data-action="play" data-id="${t.id}" aria-label="${playing?"Пауза":"Играть"}">${playing?"Ⅱ":"▶"}</button></div>
 <div class="card-info"><h3>${escapeHTML(t.title)}</h3><p>${escapeHTML(t.artist)}</p><div class="card-meta"><span>${escapeHTML(t.genre)}</span><span>${escapeHTML(t.duration)}</span></div></div></article>`;
 }).join("");
 ui.count.textContent=list.length+" треков";ui.empty.hidden=list.length!==0;grid.hidden=list.length===0;
}
function navigate(view){
 currentView=view;selectedGenre="All";
 const labels={home:["Популярное сегодня","MADE FOR YOU"],search:["Поиск музыки","DISCOVER"],library:["Моя медиатека","YOUR COLLECTION"],favorites:["Избранное","YOUR FAVORITES"]};
 ui.heading.textContent=labels[view][0];ui.eyebrow.textContent=labels[view][1];
 $("#hero").hidden=view!=="home";$("#genreSection").hidden=view!=="home";
 document.querySelectorAll("[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
 document.querySelectorAll(".genre-chip").forEach(b=>b.classList.toggle("active",b.dataset.genre==="All"));
 render();if(view==="search")searchInput.focus();
}
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.view)));
document.querySelectorAll("[data-genre]").forEach(b=>b.addEventListener("click",()=>{selectedGenre=b.dataset.genre;document.querySelectorAll(".genre-chip").forEach(x=>x.classList.toggle("active",x.dataset.genre===selectedGenre));render()}));
$("#clearGenre").addEventListener("click",()=>{selectedGenre="All";document.querySelectorAll(".genre-chip").forEach(x=>x.classList.toggle("active",x.dataset.genre==="All"));render()});
searchInput.addEventListener("input",e=>{query=e.target.value.trim();render()});

function toggleFavorite(id){
 id=Number(id);favorites=favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id];
 writeStore("sonora-favorites",favorites);render();updatePlayer();notify(favorites.includes(id)?"Добавлено в избранное ♥":"Удалено из избранного");
}
grid.addEventListener("click",e=>{const b=e.target.closest("[data-action]");if(!b)return;const id=Number(b.dataset.id);if(b.dataset.action==="like")toggleFavorite(id);else if(currentTrack?.id===id)togglePlayback();else playTrack(id)});
ui.like.addEventListener("click",()=>{if(currentTrack)toggleFavorite(currentTrack.id)});

function makeQueue(id){
 queue=visibleTracks();if(!queue.length)queue=[...tracks];
 queueIndex=queue.findIndex(t=>t.id===Number(id));
 if(queueIndex<0){queue=[...tracks];queueIndex=queue.findIndex(t=>t.id===Number(id))}
}
let errorLock=false;
async function playTrack(id,rebuild=true){
 const track=getTrack(id);if(!track)return;
 if(rebuild)makeQueue(id);
 currentTrack=track;errorLock=false;audio.pause();audio.src=track.audio;audio.load();updatePlayer();render();
 try{await audio.play()}catch(err){if(err.name==="NotAllowedError"){notify("Нажми Play, чтобы начать воспроизведение");syncPlayback()}else handleAudioError()}
}
function togglePlayback(){
 if(!currentTrack){const first=visibleTracks()[0]||tracks[0];playTrack(first.id);return}
 if(audio.paused)audio.play().catch(handleAudioError);else audio.pause();
}
function syncPlayback(){const playing=!audio.paused;ui.play.textContent=playing?"Ⅱ":"▶";ui.play.setAttribute("aria-label",playing?"Пауза":"Воспроизвести");ui.eq.classList.toggle("playing",playing);render()}
function nextTrack(){
 if(!queue.length)makeQueue(currentTrack?.id||tracks[0].id);
 if(shuffle&&queue.length>1){let n;do{n=Math.floor(Math.random()*queue.length)}while(n===queueIndex);queueIndex=n}
 else if(queueIndex<queue.length-1)queueIndex++;
 else if(repeat===1)queueIndex=0;
 else{audio.pause();audio.currentTime=0;updateProgress();return}
 playTrack(queue[queueIndex].id,false);
}
function previousTrack(){
 if(!currentTrack)return;
 if(audio.currentTime>3){audio.currentTime=0;return}
 queueIndex=Math.max(0,queueIndex-1);playTrack(queue[queueIndex].id,false);
}
ui.play.addEventListener("click",togglePlayback);ui.next.addEventListener("click",nextTrack);ui.prev.addEventListener("click",previousTrack);
$("#heroPlay").addEventListener("click",()=>playTrack((visibleTracks()[0]||tracks[0]).id));
ui.shuffle.addEventListener("click",()=>{shuffle=!shuffle;ui.shuffle.classList.toggle("active",shuffle);notify(shuffle?"Перемешивание включено":"Перемешивание выключено")});
ui.repeat.addEventListener("click",()=>{repeat=(repeat+1)%3;ui.repeat.textContent=repeat===2?"↻¹":"↻";ui.repeat.classList.toggle("active",repeat!==0);ui.repeat.setAttribute("aria-label",["Повтор выключен","Повтор плейлиста","Повтор трека"][repeat]);notify(["Повтор выключен","Повтор плейлиста","Повтор трека"][repeat])});

audio.addEventListener("play",syncPlayback);audio.addEventListener("pause",syncPlayback);
audio.addEventListener("ended",()=>{if(repeat===2){audio.currentTime=0;audio.play().catch(handleAudioError)}else nextTrack()});
function handleAudioError(){if(errorLock)return;errorLock=true;notify("Аудиофайл недоступен. Переключаем трек…");if(queue.length>1)nextTrack();else{audio.pause();syncPlayback()}setTimeout(()=>errorLock=false,1200)}
audio.addEventListener("error",()=>{if(currentTrack)handleAudioError()});

function updateProgress(){
 ui.current.textContent=formatTime(audio.currentTime);
 if(Number.isFinite(audio.duration)){ui.duration.textContent=formatTime(audio.duration);if(!seeking)progress.value=audio.currentTime/audio.duration*1000}
}
audio.addEventListener("timeupdate",updateProgress);
audio.addEventListener("loadedmetadata",updateProgress);
progress.addEventListener("input",()=>{seeking=true;if(Number.isFinite(audio.duration))ui.current.textContent=formatTime(progress.value/1000*audio.duration)});
function finishSeek(){if(Number.isFinite(audio.duration))audio.currentTime=progress.value/1000*audio.duration;seeking=false;updateProgress()}
progress.addEventListener("change",finishSeek);progress.addEventListener("pointerup",finishSeek);progress.addEventListener("keyup",e=>{if(e.key.startsWith("Arrow"))finishSeek()});

function updateVolumeIcon(){ui.mute.textContent=audio.muted||audio.volume===0?"×":"◖";ui.mute.setAttribute("aria-label",audio.muted?"Включить звук":"Отключить звук")}
volume.addEventListener("input",()=>{audio.volume=Number(volume.value);audio.muted=false;lastVolume=audio.volume;writeStore("sonora-volume",lastVolume);updateVolumeIcon()});
ui.mute.addEventListener("click",()=>{audio.muted=!audio.muted;updateVolumeIcon()});
function updatePlayer(){
 if(!currentTrack)return;
 ui.title.textContent=currentTrack.title;ui.artist.textContent=currentTrack.artist;
 ui.cover.innerHTML=`<img src="${escapeHTML(currentTrack.cover)}" alt="${escapeHTML(currentTrack.title)}">`;
 const liked=favorites.includes(currentTrack.id);ui.like.textContent=liked?"♥":"♡";ui.like.classList.toggle("liked",liked);
 ui.like.setAttribute("aria-label",liked?"Убрать из избранного":"Добавить в избранное");syncPlayback();
}
document.addEventListener("keydown",e=>{
 const target=e.target,typing=target instanceof HTMLElement&&(target.isContentEditable||["INPUT","TEXTAREA","SELECT"].includes(target.tagName));
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();searchInput.focus();return}
 if(typing||e.ctrlKey||e.metaKey||e.altKey)return;
 switch(e.code){
 case"Space":e.preventDefault();togglePlayback();break;
 case"ArrowRight":e.preventDefault();if(Number.isFinite(audio.duration))audio.currentTime=Math.min(audio.duration,audio.currentTime+5);break;
 case"ArrowLeft":e.preventDefault();audio.currentTime=Math.max(0,audio.currentTime-5);break;
 case"ArrowUp":e.preventDefault();audio.volume=Math.min(1,audio.volume+.05);volume.value=audio.volume;lastVolume=audio.volume;writeStore("sonora-volume",lastVolume);audio.muted=false;updateVolumeIcon();break;
 case"ArrowDown":e.preventDefault();audio.volume=Math.max(0,audio.volume-.05);volume.value=audio.volume;lastVolume=audio.volume;writeStore("sonora-volume",lastVolume);updateVolumeIcon();break;
 }
});
$("#backBtn").addEventListener("click",()=>navigate("home"));$("#forwardBtn").addEventListener("click",()=>navigate("library"));
function init(){writeStore("sonora-favorites",favorites);render();updateVolumeIcon();ui.current.textContent="00:00";ui.duration.textContent="00:00"}
init();