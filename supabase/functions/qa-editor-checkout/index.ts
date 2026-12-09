import {createVipCheckout,createVipPortal,vipPortalConfigured,vipPortalCustomer,vipEnabled,vipPurchaseStatus,vipConfig} from '../_shared/qa-vip-subscription.ts';
import {userFrom,json,preflight,respondError,stripe,SITE_URL,isOwner,entitlement} from '../_shared/qa.ts';
function liveApiKey() {
 const key = Deno.env.get('QA_EDITOR_STRIPE_LIVE_KEY') || '';
 return /^(sk|rk)_live_[A-Za-z0-9]+$/.test(key) ? key : '';
}
function liveReady() {
 return Deno.env.get('QA_EDITOR_LIVE_ENABLED') === 'true' &&
  Deno.env.get('QA_PHOTO_VIP_ENABLED') === 'true' &&
  vipConfig()?.livemode===true && vipPortalConfigured() && Boolean(vipConfig()?.secret);
}
async function liveStripe(path:string,body?:URLSearchParams){
 const key=liveApiKey();if(!key)throw Error('Live payment not configured');
 const r=await fetch('https://api.stripe.com/v1/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+key,...(body?{'Content-Type':'application/x-www-form-urlencoded'}:{})},body:body?.toString()});if(!r.ok)throw Error('Stripe request failed');return await r.json();
}
async function verifyTest(db:any,uid:string,id:string){
 if(!/^cs_test_[A-Za-z0-9]+$/.test(id))throw Error('Neplatná testovací relace');
 const s=await stripe('checkout/sessions/'+encodeURIComponent(id));
 if(s.livemode!==false||s.mode!=='payment'||s.client_reference_id!==uid||s.metadata?.user_id!==uid||s.metadata?.kind!=='editor_test')throw Error('Přístup k relaci není povolen');
 if(s.payment_status!=='paid')return {verified:false,payment_status:s.payment_status||'unpaid'};
 const {data:p,error}=await db.from('qa_editor_pass_catalog').select('price_czk,validity_days').eq('plan',s.metadata.plan).single();
 if(error||!p||s.currency!=='czk'||s.amount_total!==p.price_czk*100||typeof s.payment_intent!=='string')throw Error('Neplatná testovací platba');
 const pi=await stripe('payment_intents/'+encodeURIComponent(s.payment_intent));if(pi.livemode!==false||pi.status!=='succeeded'||typeof pi.latest_charge!=='string')throw Error('Neplatná testovací platba');
 const charge=await stripe('charges/'+encodeURIComponent(pi.latest_charge));if(charge.livemode!==false||charge.payment_intent!==s.payment_intent||charge.currency!=='czk'||charge.amount!==s.amount_total||!charge.paid)throw Error('Neplatná testovací platba');
 const date=new Date(Number(charge.created)*1000);if(!Number.isFinite(date.getTime()))throw Error('Invalid timestamp');
 const refunded=Boolean(charge.refunded||charge.amount_refunded>0),expires=new Date(date.getTime()+p.validity_days*86400000).toISOString();
 const {error:ge}=await db.from('qa_editor_grants').upsert({stripe_session_id:id,stripe_payment_intent_id:s.payment_intent,user_id:uid,plan:s.metadata.plan,amount_czk:p.price_czk,livemode:false,purchased_at:date.toISOString(),expires_at:expires,refunded},{onConflict:'stripe_session_id',ignoreDuplicates:true});if(ge)throw ge;
 if(refunded){const {error:re}=await db.from('qa_editor_grants').update({refunded:true}).eq('stripe_session_id',id).eq('livemode',false);if(re)throw re;}
 const {data:g,error:er}=await db.from('qa_editor_grants').select('expires_at,refunded').eq('stripe_session_id',id).eq('user_id',uid).eq('livemode',false).single();if(er||!g)throw Error('Grant unavailable');
 return {verified:!g.refunded,test_only:true,expires_at:g.expires_at,refunded:g.refunded};
}
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return preflight(req);
 if(req.method!=='POST')return json(req,{error:'Method not allowed'},405);
 try{
  const {user,db}=await userFrom(req);const body=await req.json().catch(()=>({}));
  if(body.action==='status'){
   const rights=await entitlement(db,user.id);
   const [{data:grants,error},{data:offers,error:oe}]=await Promise.all([db.from('qa_editor_grants').select('plan,expires_at,livemode').eq('user_id',user.id).eq('refunded',false).gt('expires_at',new Date().toISOString()).order('expires_at',{ascending:false}),db.from('qa_editor_pass_catalog').select('plan,checkout_enabled')]);
   if(error||oe)throw Error('License query failed');
   const live=(grants||[]).find(x=>x.livemode===true),test=rights.is_admin?(grants||[]).find(x=>x.livemode===false):null;
   const enabled=liveReady()&&vipEnabled()?(offers||[]).filter(x=>x.checkout_enabled&&x.plan==='editor_month').map(x=>x.plan):[];
   return json(req,{is_admin:rights.is_admin,editor_active:Boolean(rights.plus||live),editor_until:rights.is_admin?null:[live?.expires_at,rights.plus_until].filter(Boolean).sort().at(-1)||null,test_until:test?.expires_at||null,test_available:rights.is_admin&&(Deno.env.get('STRIPE_SECRET_KEY')||'').startsWith('sk_test_'),checkout_live:enabled.length>0,enabled_plans:enabled,subscription_manageable:Boolean(liveApiKey()&&user.email_confirmed_at&&!user.is_anonymous&&await vipPortalCustomer(db,user.id))});
  }
  const test=body.action==='test'||body.action==='verify_test';
  if(test&&(!isOwner(user.id)||!(Deno.env.get('STRIPE_SECRET_KEY')||'').startsWith('sk_test_')))return json(req,{error:'Test je dostupný pouze správci.'},403);
  if(user.is_anonymous||!user.email||!user.email_confirmed_at)return json(req,{error:'Nejprve ověřte e-mail.'},403);
  if(body.action==='sandbox_buy'||body.action==='sandbox_status'){
   const config=vipConfig();
   if(config?.livemode!==false||!config.secret||!vipEnabled())return json(req,{error:'Testovací předplatné není dostupné.'},423);
   if(body.action==='sandbox_buy')return json(req,await createVipCheckout(db,user,SITE_URL));
   const id=body.session_id;
   if(typeof id!=='string'||id.length>255||!config.sessionId.test(id))return json(req,{error:'Neplatná platební relace'},400);
   return json(req,await vipPurchaseStatus(db,user.id,id)||{state:'pending'});
  }
  if(body.action==='portal')return json(req,await createVipPortal(db,user.id,SITE_URL));
  if(body.action==='purchase_status'){
   const id=body.session_id;
   if(typeof id!=='string'||id.length>255||!/^cs_live_[A-Za-z0-9]+$/.test(id))return json(req,{error:'Neplatná platební relace'},400);
   const {data:grant,error}=await db.from('qa_editor_grants').select('expires_at,refunded')
    .eq('stripe_session_id',id).eq('user_id',user.id).eq('livemode',true).maybeSingle();
   if(error)throw Error('License query failed');
   if(!grant){const vip=liveApiKey()?await vipPurchaseStatus(db,user.id,id):null;return json(req,vip||{state:'pending'});}
   if(grant.refunded)return json(req,{state:'revoked'});
   if(!(Date.parse(grant.expires_at)>Date.now()))return json(req,{state:'expired'});
   return json(req,{state:'active',expires_at:grant.expires_at});
  }
  if(body.action==='verify_test')return json(req,await verifyTest(db,user.id,String(body.session_id||'')));
  if(body.action!=='test'&&body.action!=='buy')return json(req,{error:'Neplatná operace'},400);
  if(typeof body.plan!=='string'||!/^editor_(day|week|14days|month|90days|year)$/.test(body.plan))return json(req,{error:'Neplatný plán'},400);
  const {data:p,error}=await db.from('qa_editor_pass_catalog').select('plan,price_czk,validity_days,checkout_enabled').eq('plan',body.plan).single();if(error||!p)throw Error('Neplatný plán');
  if(!test){if(!liveReady()||!vipEnabled()||!p.checkout_enabled||p.plan!=='editor_month')return json(req,{error:'Ostrý prodej není aktivní.'},423);return json(req,await createVipCheckout(db,user,SITE_URL));}
  const success=SITE_URL+(SITE_URL.includes('?')?'&':'?')+'editor_payment=success&session_id={CHECKOUT_SESSION_ID}';
  const cancel=SITE_URL+(SITE_URL.includes('?')?'&':'?')+'editor_payment=cancel';
  const kind=test?'editor_test':'editor_live';
  const form=new URLSearchParams({mode:'payment','allowed_payment_method_types[0]':'card','line_items[0][price_data][currency]':'czk','line_items[0][price_data][unit_amount]':String(p.price_czk*100),'line_items[0][price_data][product_data][name]':'QA Studio Editor – '+p.validity_days+' days'+(test?' (TEST)':''),'line_items[0][quantity]':'1',client_reference_id:user.id,customer_email:user.email,success_url:success,cancel_url:cancel,'metadata[user_id]':user.id,'metadata[plan]':p.plan,'metadata[kind]':kind,'payment_intent_data[metadata][kind]':kind,'payment_intent_data[metadata][plan]':p.plan,'payment_intent_data[metadata][user_id]':user.id});
  const s=await (test?stripe:liveStripe)('checkout/sessions',form);
  if(s.livemode!==!test||typeof s.url!=='string'||!s.url.startsWith('https://checkout.stripe.com/'))throw Error('Unexpected payment environment');
  return json(req,{test_only:test,url:s.url,checkout_session_id:s.id});
 }catch(e){return respondError(req,e)}
});
