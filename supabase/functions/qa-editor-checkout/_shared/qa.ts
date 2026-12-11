import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
export const SITE_URL=Deno.env.get('SITE_URL')||'https://cizekanek-cyber.github.io/QA-Studio-AI-PRO/';
const siteOrigin=new URL(SITE_URL).origin;
// Explicit trusted origins. Never use wildcard CORS on authenticated account/billing endpoints.
const trustedOrigins=new Set([siteOrigin,'https://cizekanek-cyber.github.io','https://qastudioaipro.com','https://www.qastudioaipro.com']);
export function headers(req:Request){
 const requested=req.headers.get('Origin')||'';
 const allowed=trustedOrigins.has(requested)?requested:siteOrigin;
 return {'Access-Control-Allow-Origin':allowed,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS','Vary':'Origin','Cache-Control':'no-store'};
}
export function json(req:Request,obj:unknown,status=200){return new Response(JSON.stringify(obj),{status,headers:{...headers(req),'content-type':'application/json;charset=utf-8'}});}
export function preflight(req:Request){return new Response(null,{status:204,headers:headers(req)});}
export function db(){const url=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');if(!url||!key)throw Error('Server configuration missing');return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});}
export async function userFrom(req:Request){const bearer=req.headers.get('authorization')||'';const token=bearer.match(/^Bearer\s+(.+)$/i)?.[1];if(!token)throw Error('Přihlášení je vyžadováno');const supa=db();const {data,error}=await supa.auth.getUser(token);if(error||!data?.user)throw Error('Neplatné přihlášení');return {user:data.user,db:supa};}
export function isOwner(id:string){const configured=Deno.env.get('ADMIN_USER_ID');const initialOwner='1ff8d8be-db3c-4ae9-98df-3ca1db193754';return id===initialOwner||Boolean(configured&&configured===id);}
export function respondError(req:Request,e:unknown){const message=e instanceof Error?e.message:'Unknown error';console.error('QA Server error:',message);const known=/^(Přihlášení|Neplatné přihlášení|Neplatný plán|Neplatná šablona|Nemáte|Přístup|Chybí|Prodej|Licence|Předplatné)/.test(message);return json(req,{error:known?message:'Operace se nezdařila. Kontaktujte podporu.'},known?400:500);}
export async function stripe(path:string,body?:URLSearchParams){const sk=Deno.env.get('STRIPE_SECRET_KEY');if(!sk)throw Error('Server configuration missing');const res=await fetch('https://api.stripe.com/v1/'+path,{method:body?'POST':'GET',headers:{'Authorization':'Bearer '+sk,...(body?{'Content-Type':'application/x-www-form-urlencoded'}:{})},body:body?.toString()});const data=await res.json();if(!res.ok)throw Error('Stripe API call failed '+res.status);return data;}
export function assetPlan(path:string):'christmas'|'plus'{const specs:[RegExp,number,'christmas'|'plus'][]=[
 [/^christmas\/CHRISTMAS_(\d{3})\.jpg$/,36,'christmas'],
 [/^luxury\/QA-REAL-(\d{3})\.jpg$/,200,'plus'],
 [/^fantasy\/FANTASY_(\d{3})\.jpg$/,200,'plus'],
 [/^cats\/CAT_(\d{3})\.jpg$/,55,'plus'],
 [/^prompts\/SCENE_(\d{3})\.txt$/,800,'plus'],
 [/^prompts\/ANIMAL_(\d{3})\.txt$/,200,'plus']
 ];for(const [re,max,plan] of specs){const m=path.match(re);if(m&&Number(m[1])>=1&&Number(m[1])<=max)return plan;}throw Error('Neplatná šablona');}
export async function entitlement(supa:ReturnType<typeof db>,id:string){
 const now=new Date().toISOString();
 const [{data:p,error:ep},{data:s,error:es},{data:g,error:eg}]=await Promise.all([
  supa.from('qa_purchases').select('plan,refunded').eq('user_id',id),
  supa.from('qa_subscriptions').select('status,period_end,plan').eq('user_id',id),
  supa.from('qa_ai_credit_grants').select('plan,expires_at').eq('user_id',id).eq('refunded',false).gt('expires_at',now)
 ]);
 if(ep||es||eg)throw Error('Unable to read entitlement');
 const valid=(s||[]).filter((x:any)=>['active','trialing'].includes(x.status)&&x.period_end&&new Date(x.period_end).getTime()>Date.now());
 const subscriptionPro=valid.some((x:any)=>['plus_month','plus_year','pro_month','pro_year','vip_month','vip_year'].includes(x.plan));
 const subscriptionVip=valid.some((x:any)=>['vip_month','vip_year'].includes(x.plan));
 const prepaid=(g||[]).length>0;
 const owner=isOwner(id);
 const expires=[...valid.map((x:any)=>x.period_end),...(g||[]).map((x:any)=>x.expires_at)].sort().at(-1)||null;
 return {
  plus:subscriptionPro||prepaid||owner,vip:subscriptionVip||owner,
  tier:owner?'admin':subscriptionVip?'vip':subscriptionPro||prepaid?'pro':'free',
  plus_until:expires,
  christmas:(p||[]).some((x:any)=>x.plan==='christmas'&&!x.refunded),
  is_admin:owner,prepaid_active:prepaid
 };
}
