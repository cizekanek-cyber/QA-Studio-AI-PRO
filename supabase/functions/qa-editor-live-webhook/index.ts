import {handleVipEvent,vipConfig} from '../_shared/qa-vip-subscription.ts';
import {db} from '../_shared/qa.ts';
function toHex(u:Uint8Array){return Array.from(u,b=>b.toString(16).padStart(2,'0')).join('')}
function equal(a:string,b:string){if(a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0}
async function verify(body:string,sig:string,key:string){const parts=sig.split(',');const t=parts.find(x=>x.trim().startsWith('t='))?.trim().slice(2);const signatures=parts.filter(x=>x.trim().startsWith('v1=')).map(x=>x.trim().slice(3));if(!t||!/^\d+$/.test(t)||Math.abs(Date.now()/1000-Number(t))>300||!signatures.length)return false;const h=await crypto.subtle.importKey('raw',new TextEncoder().encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);const d=await crypto.subtle.sign('HMAC',h,new TextEncoder().encode(t+'.'+body));return signatures.some(s=>equal(s,toHex(new Uint8Array(d))))}

function liveApiKey() {
 const key = Deno.env.get('QA_EDITOR_STRIPE_LIVE_KEY') || '';
 return /^(sk|rk)_live_[A-Za-z0-9]+$/.test(key) ? key : '';
}
async function liveStripe(path:string){
 const key=liveApiKey();if(!key)throw Error('Missing configuration');
 const r=await fetch('https://api.stripe.com/v1/'+path,{headers:{Authorization:'Bearer '+key}});if(!r.ok)throw Error('Stripe verification failed');return await r.json();
}
Deno.serve(async(req:Request)=>{
 if(req.method!=='POST')return new Response('Method not allowed',{status:405});
 const config=vipConfig();
 const secret=config?.secret;
 if(!config||!secret)return new Response('Not configured',{status:503});
 const raw=await req.text();if(raw.length>2_000_000)return new Response('Too large',{status:413});
 if(!await verify(raw,req.headers.get('stripe-signature')||'',secret))return new Response('Invalid signature',{status:400});
 let event:any;try{event=JSON.parse(raw)}catch{return new Response('Malformed JSON',{status:400})}
 if(event.livemode!==config.livemode)return new Response('Invalid environment',{status:400});
 try{
  const supa=db(),o=event.data?.object||{};
  await handleVipEvent(supa,event);
  if(!config.livemode)return new Response('ok',{status:200});
  if(['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type)&&o.metadata?.kind==='editor_live'&&o.payment_status==='paid'){
   const id=String(o.id||'');if(!/^cs_live_[A-Za-z0-9]+$/.test(id))throw Error('Invalid session');
   const s=await liveStripe('checkout/sessions/'+encodeURIComponent(id));
   const uid=String(s.client_reference_id||''),plan=String(s.metadata?.plan||'');
   if(s.livemode!==true||s.mode!=='payment'||s.payment_status!=='paid'||s.currency!=='czk'||s.metadata?.kind!=='editor_live'||s.metadata?.user_id!==uid||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uid)||!/^editor_(day|week|14days|month|90days|year)$/.test(plan))throw Error('Invalid paid session');
   const {data:p,error}=await supa.from('qa_editor_pass_catalog').select('price_czk,validity_days').eq('plan',plan).single();if(error||!p||s.amount_total!==p.price_czk*100||typeof s.payment_intent!=='string')throw Error('Invalid price');
   const pi=await liveStripe('payment_intents/'+encodeURIComponent(s.payment_intent));if(pi.livemode!==true||pi.status!=='succeeded'||typeof pi.latest_charge!=='string')throw Error('Invalid payment intent');
   const c=await liveStripe('charges/'+encodeURIComponent(pi.latest_charge));if(c.livemode!==true||c.payment_intent!==s.payment_intent||c.currency!=='czk'||c.amount!==s.amount_total||!c.paid)throw Error('Invalid charge');
   const date=new Date(Number(c.created)*1000);if(!Number.isFinite(date.getTime()))throw Error('Invalid payment time');
   const revoked=Boolean(c.refunded||c.amount_refunded>0||c.disputed);
   const {error:ge}=await supa.from('qa_editor_grants').upsert({stripe_session_id:id,stripe_payment_intent_id:s.payment_intent,user_id:uid,plan,amount_czk:p.price_czk,livemode:true,purchased_at:date.toISOString(),expires_at:new Date(date.getTime()+p.validity_days*86400000).toISOString(),refunded:revoked},{onConflict:'stripe_session_id',ignoreDuplicates:true});if(ge)throw ge;
   // A refund notification may have arrived after the first charge read and before the grant existed.
   const currentCharge=revoked?c:await liveStripe('charges/'+encodeURIComponent(pi.latest_charge));
   if(currentCharge.refunded||currentCharge.amount_refunded>0||currentCharge.disputed){
    const {error:re}=await supa.from('qa_editor_grants').update({refunded:true}).eq('stripe_session_id',id).eq('livemode',true);
    if(re)throw re;
   }
  }
  if((event.type==='charge.refunded'&&Number(o.amount_refunded)>0)||event.type==='charge.dispute.created'){
   const intent=typeof o.payment_intent==='string'?o.payment_intent:null;
   if(intent&&o.livemode===true){const {error}=await supa.from('qa_editor_grants').update({refunded:true}).eq('stripe_payment_intent_id',intent).eq('livemode',true);if(error)throw error;}
  }
  return new Response('ok',{status:200});
 }catch(e){console.error('Editor live webhook failed',e instanceof Error?e.message:'Unknown error');return new Response('Retry later',{status:500})}
});
