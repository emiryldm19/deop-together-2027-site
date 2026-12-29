
const ROOT = Deno.env.get("SUPABASE_URL") + "/rest/v1/";
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET,POST,OPTIONS","Access-Control-Allow-Headers":"content-type,apikey,authorization","Cache-Control":"no-store"};
const respond=(body:unknown,status=200)=>Response.json(body,{status,headers:cors});
const fail=(message:string,status=400)=>respond({error:message},status);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const categories:Record<string,string[]>={message:["Appreciation","New Year Wish","Team Spirit","Shout-out"],memory:["Team Moments","Milestones","Events","Behind the Scenes"],vision:["Innovation","Learning & Growth","Team Culture","Customer Impact","Personal Goal"]};
async function db(path:string,method="GET",data?:unknown,prefer?:string){
 const r=await fetch(ROOT+path,{method,headers:{apikey:KEY,Authorization:"Bearer "+KEY,"Content-Type":"application/json",...(prefer?{Prefer:prefer}:{})},...(data===undefined?{}:{body:JSON.stringify(data)})});
 if(!r.ok){console.error("database status",r.status);throw new Error("database");}
 const raw=await r.text();return raw?JSON.parse(raw):null;
}
async function hash(value:string){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,"0")).join("");}
function clean(value:unknown,max:number){return typeof value==="string"&&value.trim().length>0&&value.trim().length<=max?value.trim():null;}
function photoData(value:unknown){if(typeof value!=="string"||value.length>2796250)return null;const m=value.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);if(!m)return null;try{const bin=atob(m[2]);if(bin.length>2097152)return null;const mime=m[1];if(mime==="jpeg"&&!(bin.charCodeAt(0)===255&&bin.charCodeAt(1)===216))return null;if(mime==="png"&&!(bin.charCodeAt(0)===137&&bin.slice(1,4)==="PNG"))return null;if(mime==="webp"&&!(bin.slice(0,4)==="RIFF"&&bin.slice(8,12)==="WEBP"))return null;return {mime,bin};}catch{return null;}}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 try{
  if(!KEY)return fail("Board setup incomplete.",503);
  if(req.method==="GET"){
   const id=new URL(req.url).searchParams.get("photo")||"";
   if(!UUID.test(id))return fail("Not found.",404);
   const rows=await db("deop_posts?select=photo&id=eq."+id);
   const p=photoData(rows?.[0]?.photo);if(!p)return fail("Not found.",404);
   return new Response(Uint8Array.from(p.bin,c=>c.charCodeAt(0)),{headers:{...cors,"Content-Type":"image/"+p.mime,"X-Content-Type-Options":"nosniff"}});
  }
  if(req.method!=="POST")return fail("Method not allowed.",405);
  if(Number(req.headers.get("content-length")||0)>2900000)return fail("Request is too large.",413);
  const raw=await req.text();if(raw.length>2900000)return fail("Request is too large.",413);
  let d;try{d=JSON.parse(raw);}catch{return fail("Invalid request.");}
  if(!d||typeof d.visitor!=="string"||!/^[a-f0-9]{64}$/.test(d.visitor))return fail("Invalid visitor.",403);
  const owner=await hash("guest:"+d.visitor);
  if(d.action==="list")return respond({posts:await db("rpc/deop_board_list","POST",{p_owner:owner})});
  if(d.action==="like"||d.action==="delete"){
   if(typeof d.id!=="string"||!UUID.test(d.id))return fail("Invalid post.");
   if(d.action==="delete"){
    const rows=await db("deop_posts?id=eq."+d.id+"&owner_hash=eq."+owner,"DELETE",undefined,"return=representation");
    return rows?.length?respond({ok:true}):fail("You can only delete your own contribution.",403);
   }
   if(typeof d.liked!=="boolean")return fail("Invalid reaction.");
   if(d.liked)await db("deop_reactions?on_conflict=post_id,owner_hash","POST",{post_id:d.id,owner_hash:owner},"resolution=ignore-duplicates,return=minimal");
   else await db("deop_reactions?post_id=eq."+d.id+"&owner_hash=eq."+owner,"DELETE");
   return respond({ok:true});
  }
  if(d.action!==undefined&&d.action!=="create")return fail("Invalid action.");
  const name=clean(d.name,60),title=clean(d.title,100),body=clean(d.body,800),kind=d.kind,category=d.category;
  if(!name||!title||!body||typeof kind!=="string"||!Object.hasOwn(categories,kind)||!categories[kind].includes(category))return fail("Please complete all fields.");
  if(d.photo&&(kind!=="memory"||!photoData(d.photo)))return fail("Choose a JPEG, PNG or WebP image under 2 MB.");
  const recent=await db("deop_posts?select=id&owner_hash=eq."+owner+"&created=gte."+(Date.now()-60000)+"&limit=5");
  if(recent.length>=5)return fail("Please wait before posting again.",429);
  const rows=await db("deop_posts?select=id","POST",{owner_hash:owner,name,kind,category,title,body,photo:d.photo||null},"return=representation");
  return respond({ok:true,id:rows[0].id},201);
 }catch(e){console.error("board request failed",e instanceof Error?e.message:"unknown");return fail("The board is temporarily unavailable. Please try again.",503);}
});
