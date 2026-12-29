"use strict";
const $ = id => document.getElementById(id);
const walls = {
  message:{eyebrow:"Celebrate our people",heading:"Words that matter.",desc:"A small thank you can make a big difference. Recognize a teammate, share a wish, or leave a note for the DEOP team.",action:"Write a message",empty:"Start the conversation",prompt:"Who made your 2026 a little brighter?",icon:"✳",categories:["Appreciation","New Year Wish","Team Spirit","Shout-out"]},
  memory:{eyebrow:"Remember our year",heading:"Moments worth keeping.",desc:"From shared milestones to everyday moments, collect the memories that made our year at DEOP special.",action:"Share a memory",empty:"Make the first memory",prompt:"What moment from 2026 stayed with you?",icon:"◫",categories:["Team Moments","Milestones","Events","Behind the Scenes"]},
  vision:{eyebrow:"Build our future",heading:"Imagine what's next.",desc:"What would you love to learn, build, or achieve together in 2027? Share a vision and inspire the team.",action:"Share your vision",empty:"Plant the first idea",prompt:"What should we build, learn or celebrate in 2027?",icon:"✦",categories:["Innovation","Learning & Growth","Team Culture","Customer Impact","Personal Goal"]}
};
let active="message", filter="All", posts=[], authorized=false, loaded=false, photo=null, toastTimer, pending=null;
const API="https://prmcscduhvkpmxhpuomq.supabase.co/functions/v1/deop-board";
const API_KEY="sb_publishable_cKwaTrqhDTFLXjEWka1h0g_GW_0z03x";
let visitor;
try{ visitor=localStorage.getItem("deop-pages-visitor"); }catch{}
if(!visitor||!(/^[a-f0-9]{64}$/).test(visitor)){
 visitor=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
 try{localStorage.setItem("deop-pages-visitor",visitor);}catch{}
}
const el=(tag,cls,content)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(content!==undefined)n.textContent=content;return n;};
function button(cls,label,click){const b=el("button",cls,label);b.type="button";b.addEventListener("click",click);return b;}
function toast(message){$("toast").textContent=message;$("toast").hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").hidden=true,4000);}
async function api(path,method="GET",body){
  if(path==="/api/session")return {authorized:true,demo:false};
  const headers={"Content-Type":"application/json",apikey:API_KEY};
  let data={visitor,action:"list"};
  if(path==="/api/posts"&&method==="POST")data={...body,visitor};
  else if(path.endsWith("/like"))data={visitor,action:"like",id:path.split("/")[3],liked:body.liked};
  else if(method==="DELETE")data={visitor,action:"delete",id:path.split("/")[3]};
  const res=await fetch(API,{method:"POST",headers,body:JSON.stringify(data),credentials:"omit",cache:"no-store",mode:"cors"});
  const result=await res.json();
  if(!res.ok)throw new Error(result.error||"Something went wrong.");
  if(result.posts)result.posts=result.posts.map(p=>({...p,has_photo:!!p.has_photo,created:new Date(p.created).toISOString()}));
  return result;
}
function countdown(){
  const left=Math.max(0,Math.floor((Date.parse("2027-01-01T00:00:00-05:00")-Date.now())/1000));
  if(left===0){$("countdown").replaceChildren(el("strong","newyear","Happy New Year, DEOP!"));return;}
  const nums=[Math.floor(left/86400),Math.floor(left%86400/3600),Math.floor(left%3600/60),left%60];
  $("countdown").querySelectorAll("b").forEach((b,i)=>b.textContent=String(nums[i]).padStart(2,"0"));
}
countdown();setInterval(countdown,1000);
function switchWall(kind,scroll=false){
  active=kind;filter="All";$("search").value="";
  document.querySelectorAll("[data-tab]").forEach(b=>{const yes=b.dataset.tab===active;b.classList.toggle("selected",yes);b.setAttribute("aria-selected",String(yes));});
  const w=walls[active];$("board-eyebrow").textContent=w.eyebrow;$("board-title").textContent=w.heading;$("board-description").textContent=w.desc;$("write").textContent="＋ "+w.action;
  renderFilters();renderPosts();if(scroll)$("walls").scrollIntoView({behavior:"smooth",block:"start"});
}
function renderFilters(){
  $("filters").replaceChildren(...["All",...walls[active].categories].map(c=>button("filter "+(filter===c?"active":""),c,()=>{filter=c;renderFilters();renderPosts();})));
}
function empty(title,prompt,action,label){
  const box=el("div","empty");box.append(el("span","wall-icon "+active,walls[active].icon),el("h4","",title),el("p","",prompt),button("outline",label,action));return box;
}
function showAccess(){if(!$("access").open)$("access").showModal();}
function renderPosts(){
  if(!loaded)return;
  $("total").textContent=posts.length;
  Object.keys(walls).forEach(k=>$("count-"+k).textContent=posts.filter(p=>p.kind===k).length);
  if(!authorized){$("posts").replaceChildren(empty("Team access required","Enter the team access code to view contributions.",showAccess,"Unlock board"));return;}
  const q=$("search").value.trim().toLowerCase();
  const result=posts.filter(p=>p.kind===active&&(filter==="All"||p.category===filter)&&[p.title,p.body,p.name].join(" ").toLowerCase().includes(q));
  if($("sort").value==="liked")result.sort((a,b)=>b.likes-a.likes||b.created.localeCompare(a.created));
  if(!result.length){const filtered=q||filter!=="All";const w=walls[active];$("posts").replaceChildren(empty(filtered?"No matching contributions":w.empty,filtered?"Try another search or category.":w.prompt,filtered?()=>{filter="All";$("search").value="";renderFilters();renderPosts();}:()=>compose(active),filtered?"Clear filters":w.action));return;}
  const grid=el("div","grid");
  for(const p of result){
    const card=el("article","post");
    if(p.has_photo){const image=document.createElement("img");image.src=API+"?photo="+encodeURIComponent(p.id);image.alt=p.title;image.loading="lazy";const view=button("post-photo","",()=>{$("enlarged").src=image.src;$("lightbox").showModal();});view.setAttribute("aria-label","Enlarge "+p.title);view.append(image);card.append(view);}
    const content=el("div","post-content");
    content.append(el("span","tag",p.category),el("h4","",p.title),el("p","body",p.body));
    const foot=el("div","post-foot"),author=el("div","author");
    author.append(el("strong","",p.name),el("small","",new Date(p.created).toLocaleDateString("en-CA",{month:"short",day:"numeric",year:"numeric"})));
    const like=button("react"+(p.liked?" liked":""),(p.liked?"♥ ":"♡ ")+p.likes,async()=>{like.disabled=true;try{await api("/api/posts/"+p.id+"/like","POST",{liked:!p.liked});await refresh();}catch(e){toast(e.message);}finally{like.disabled=false;}});
    like.setAttribute("aria-label",p.liked?"Remove like":"Like contribution");like.setAttribute("aria-pressed",String(!!p.liked));
    foot.append(el("span","avatar",p.name.slice(0,2).toUpperCase()),author,like);
    if(p.mine){const del=button("delete","×",async()=>{if(!window.confirm("Remove your contribution?"))return;try{await api("/api/posts/"+p.id,"DELETE");await refresh();toast("Contribution removed.");}catch(e){toast(e.message);}});del.setAttribute("aria-label","Delete your contribution");foot.append(del);}
    content.append(foot);card.append(content);grid.append(card);
  }
  $("posts").replaceChildren(grid);
}
async function refresh(){
  try{const info=await api("/api/session");authorized=info.authorized;$("mode").textContent="Public celebration board";
    posts=authorized?(await api("/api/posts")).posts:[];loaded=true;renderPosts();}
  catch(e){$("posts").replaceChildren(empty("Unable to load the wall",e.message,refresh,"Try again"));}
}
function updateForm(){
  const k=$("kind").value,w=walls[k];$("form-title").textContent=w.action;$("body-label").textContent=k==="memory"?"Tell us about the memory":k==="vision"?"Tell us about your vision":"Your message";
  $("category").replaceChildren(...w.categories.map(c=>{const o=el("option","",c);o.value=c;return o;}));
  $("photo-field").hidden=k!=="memory";if(k!=="memory"){photo=null;$("photo").value="";$("photo-preview").hidden=true;}
}
function compose(kind){
  if(!authorized){toast("Connecting to the shared board. Please try again in a moment.");return;}
  $("post-form").reset();$("kind").value=kind;photo=null;$("photo-preview").hidden=true;$("form-error").textContent="";updateForm();$("composer").showModal();
}
document.querySelectorAll("[data-switch]").forEach(b=>b.addEventListener("click",()=>switchWall(b.dataset.switch,true)));
document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>switchWall(b.dataset.tab)));
document.querySelectorAll("[data-compose]").forEach(b=>b.addEventListener("click",()=>compose(b.dataset.compose)));
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>$(b.dataset.close).close()));
$("write").addEventListener("click",()=>compose(active));$("search").addEventListener("input",renderPosts);$("sort").addEventListener("change",renderPosts);$("kind").addEventListener("change",updateForm);
$("photo").addEventListener("change",()=>{
  photo=null;$("photo-preview").hidden=true;$("form-error").textContent="";const file=$("photo").files[0];if(!file)return;
  if(file.size>2*1024*1024||!["image/jpeg","image/png","image/webp"].includes(file.type)){$("form-error").textContent="Choose a JPEG, PNG or WebP image under 2 MB.";$("photo").value="";return;}
  const reader=new FileReader();reader.onload=()=>{photo=reader.result;$("photo-preview").src=photo;$("photo-preview").hidden=false;};reader.readAsDataURL(file);
});
$("post-form").addEventListener("submit",async e=>{
  e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));if(photo)data.photo=photo;$("submit").disabled=true;$("submit").textContent="Posting…";$("form-error").textContent="";
  try{await api("/api/posts","POST",data);$("composer").close();switchWall(data.kind,true);await refresh();toast("Your contribution is on the wall!");}catch(err){$("form-error").textContent=err.message;}finally{$("submit").disabled=false;$("submit").textContent="Post to wall";}
});
$("access-form").addEventListener("submit",async e=>{e.preventDefault();$("access-error").textContent="";try{await api("/api/login","POST",Object.fromEntries(new FormData(e.currentTarget)));$("access").close();e.currentTarget.reset();await refresh();if(pending){const k=pending;pending=null;compose(k);}}catch(err){$("access-error").textContent=err.message;}});
renderFilters();refresh();setInterval(refresh,20000);
