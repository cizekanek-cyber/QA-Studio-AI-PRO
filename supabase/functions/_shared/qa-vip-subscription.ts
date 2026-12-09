import {vipSubscriptionState} from './qa-vip-subscription-policy.mjs';

import {vipEnvironment} from './qa-vip-environment.mjs';

export const vipConfig = () => vipEnvironment(name => Deno.env.get(name));
function requireVipConfig() {
 const config = vipConfig();
 if (!config) throw Error('Stripe subscription not configured');
 return config;
}
// Explicit version keeps the invoice/charge relationship stable.
export async function vipStripe(path:string, body?:URLSearchParams, idempotencyKey?:string){
 const {key}=requireVipConfig();
 const r=await fetch('https://api.stripe.com/v1/'+path,{method:body?'POST':'GET',headers:{
  Authorization:'Bearer '+key,'Stripe-Version':'2024-10-28.acacia',
  ...(body?{'Content-Type':'application/x-www-form-urlencoded'}:{}),
  ...(idempotencyKey?{'Idempotency-Key':idempotencyKey}:{})},body:body?.toString()});
 if(!r.ok)throw Error('Stripe subscription request failed '+r.status);
 return await r.json();
}
export function vipEnabled(){return Deno.env.get('QA_VIP_SUBSCRIPTION_ENABLED')==='true'}
const uidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const objectId=(value:any,prefix:string)=>typeof value==='string'&&value.startsWith(prefix)&&/^[A-Za-z0-9_]+$/.test(value)?value:null;
const portalConfiguration = () => vipConfig()?.portal;
export async function vipPortalCustomer(db:any, uid:string) {
 if (!portalConfiguration() || !uidPattern.test(uid)) return null;
 const {data,error} = await db.from('qa_subscriptions')
  .select('stripe_customer_id').eq('user_id',uid).eq('plan','vip_month')
  .not('stripe_customer_id','is',null).order('updated_at',{ascending:false}).limit(1).maybeSingle();
 if(error) throw error;
 return objectId(data?.stripe_customer_id,'cus_');
}
export async function createVipPortal(db:any, uid:string, site:string) {
 const configuration = portalConfiguration();
 const customer = await vipPortalCustomer(db,uid);
 if (!customer || !configuration) throw Error('Předplatné nebylo nalezeno.');
 const session = await vipStripe('billing_portal/sessions',
  new URLSearchParams({configuration, customer, return_url:site}));
 if (session.livemode !== requireVipConfig().livemode || session.customer !== customer ||
     new URL(session.url).origin !== 'https://billing.stripe.com') throw Error('Unexpected portal response');
 return {url:session.url};
}
export function vipPortalConfigured() {return Boolean(portalConfiguration());}
export async function createVipCheckout(db:any,user:any,site:string){
 if(!vipEnabled()||!vipPortalConfigured()||user.is_anonymous===true||!user.email_confirmed_at||!uidPattern.test(user.id))throw Error('Předplatné není dostupné');
 const {data:existing,error}=await db.from('qa_subscriptions').select('status').eq('user_id',user.id).eq('plan','vip_month');
 if(error)throw error;
 if(existing?.some((x:any)=>['active','trialing','past_due','incomplete'].includes(x.status)))throw Error('Předplatné již existuje');
 const config=requireVipConfig();
 const separator=site.includes('?')?'&':'?';
 const params=new URLSearchParams({mode:'subscription','consent_collection[terms_of_service]':'required','line_items[0][price]':config.price,'line_items[0][quantity]':'1',client_reference_id:user.id,customer_email:user.email,success_url:site+separator+'editor_payment=success&session_id={CHECKOUT_SESSION_ID}',cancel_url:site+separator+'editor_payment=cancel','metadata[kind]':'vip_subscription','metadata[user_id]':user.id,'metadata[plan]':'vip_month','subscription_data[metadata][kind]':'vip_subscription','subscription_data[metadata][user_id]':user.id,'subscription_data[metadata][plan]':'vip_month'});
 const session=await vipStripe('checkout/sessions',params,'qa-vip-'+user.id+'-'+Math.floor(Date.now()/3600000));
 if(session.livemode!==config.livemode||!config.sessionId.test(session.id)||session.mode!=='subscription'||!String(session.url).startsWith('https://checkout.stripe.com/'))throw Error('Unexpected checkout response');
 return {test_only:!config.livemode,url:session.url,checkout_session_id:session.id};
}
export async function syncVipSubscription(db:any,id:string){
 const config=requireVipConfig();
 if(!objectId(id,'sub_'))throw Error('Invalid subscription id');
 // Optimistic compare-and-swap prevents older concurrent requests from overwriting newer snapshots.
 for(let attempt=0;attempt<4;attempt++){
  const {data:old,error:readError}=await db.from('qa_subscriptions').select('user_id,plan,updated_at').eq('stripe_subscription_id',id).maybeSingle();
  if(readError)throw readError;
  const sub=await vipStripe('subscriptions/'+encodeURIComponent(id));
  if(sub.livemode!==config.livemode||sub.metadata?.kind!=='vip_subscription')return null;
  let invoice=null,charge=null;
  if(sub.status==='active'&&objectId(sub.latest_invoice,'in_')){
   invoice=await vipStripe('invoices/'+encodeURIComponent(sub.latest_invoice));
   if(objectId(invoice.charge,'ch_'))charge=await vipStripe('charges/'+encodeURIComponent(invoice.charge));
  }
  const row=vipSubscriptionState(sub,invoice,charge,config.price,Date.now(),config.livemode);
  if(!row)return null;
  if(old&&(old.user_id!==row.user_id||old.plan!==row.plan))throw Error('Subscription ownership conflict');
  const stamp=new Date(Math.max(Date.now(),old?Date.parse(old.updated_at)+1:0)).toISOString();
  const values={...row,updated_at:stamp};
  if(!old){
   const {error}=await db.from('qa_subscriptions').insert(values);
   if(!error)return row;
   if(error.code!=='23505')throw error;
  }else{
   const {data,error}=await db.from('qa_subscriptions').update(values).eq('stripe_subscription_id',id).eq('updated_at',old.updated_at).select('stripe_subscription_id');
   if(error)throw error;
   if(data?.length===1)return row;
  }
 }
 throw Error('Concurrent subscription update; retry');
}
export async function vipPurchaseStatus(db:any,uid:string,sessionId:string){
 const config=requireVipConfig();
 if(!config.sessionId.test(sessionId))return null;
 const s=await vipStripe('checkout/sessions/'+encodeURIComponent(sessionId));
 if(s.metadata?.kind!=='vip_subscription')return null;
 if(s.livemode!==config.livemode||s.mode!=='subscription'||s.client_reference_id!==uid||s.metadata.user_id!==uid)throw Error('Přístup k relaci není povolen');
 const id=objectId(s.subscription,'sub_');
 if(!id||s.payment_status!=='paid')return {state:'pending'};
 const row=await syncVipSubscription(db,id);
 if(!row||row.user_id!==uid)return {state:'pending'};
 return row.status==='active'?{state:'active',expires_at:row.period_end}:{state:row.status==='canceled'?'revoked':'pending'};
}
export async function handleVipEvent(db:any,event:any){
 if(event.livemode!==requireVipConfig().livemode)return;
 const o=event.data?.object||{};
 let id:string|null=null;
 if(['customer.subscription.created','customer.subscription.updated','customer.subscription.deleted'].includes(event.type)){
  if(o.metadata?.kind!=='vip_subscription')return;
  id=objectId(o.id,'sub_');
 }else if(['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type)){
  if(o.metadata?.kind!=='vip_subscription'||o.mode!=='subscription')return;
  id=objectId(o.subscription,'sub_');
 }else if(['invoice.paid','invoice.payment_failed','invoice.voided','invoice.marked_uncollectible'].includes(event.type)){
  id=objectId(o.subscription||o.parent?.subscription_details?.subscription,'sub_');
 }else if(['charge.refunded','charge.dispute.created','charge.dispute.closed'].includes(event.type)){
  const chargeId=objectId(event.type==='charge.refunded'?o.id:o.charge,'ch_');
  if(!chargeId)return;
  const ch=await vipStripe('charges/'+encodeURIComponent(chargeId));
  const invoiceId=objectId(ch.invoice,'in_');
  if(!invoiceId)return;
  const inv=await vipStripe('invoices/'+encodeURIComponent(invoiceId));
  id=objectId(inv.subscription||inv.parent?.subscription_details?.subscription,'sub_');
 }
 if(!id)return;
 await syncVipSubscription(db,id);
}
