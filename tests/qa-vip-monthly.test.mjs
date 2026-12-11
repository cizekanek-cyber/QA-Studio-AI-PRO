import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createTemplateHandler} from '../supabase/functions/qa-photo-template-access/policy.mjs';
import {vipSubscriptionState,VIP_PRICE_ID} from '../supabase/functions/_shared/qa-vip-subscription-policy.mjs';

const user = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const epoch = Date.parse('2026-12-09T12:00:00Z');
const expiry = '2027-01-09T12:00:00.000Z';
const recipe = {bg:'#000000',ink:'#FFFFFF',mark:'TEST',x:.1,y:.1,w:.8,h:.7};
const paid = {user_id:user,plan:'vip_month',status:'active',period_end:expiry};
const pass = {user_id:user,plan:'editor_month',refunded:false,livemode:true,expires_at:expiry};
const origin = 'https://cizekanek-cyber.github.io';
function fixture({subscription,grant,enabled=true,userId=user,clock=()=>epoch,load}={}) {
 let recipeReads = 0;
 const handle = createTemplateHandler({
  origins:new Set([origin]), authenticate:async token=>token==='fixture'?{id:userId,email_confirmed_at:expiry}:null,
  isOwner:()=>false, enabled:()=>enabled, findGrant:async()=>grant, findSubscription:async()=>subscription,
  loadRecipe:async()=>{recipeReads++;return load?.() ?? recipe}, clock,
 });
 return {reads:()=>recipeReads, request:()=>handle(new Request(origin+'/qa-photo-template-access',{
  method:'POST',headers:{origin,'content-type':'application/json',authorization:'Bearer fixture'},
  body:JSON.stringify({id:'reels-glow'}),
 }))};
}
test('paid customer can request a private photo recipe; response does not cache it',async()=>{
 const x=fixture({subscription:paid});const res=await x.request();
 assert.equal(res.status,200);assert.deepEqual(await res.json(),{recipe});assert.match(res.headers.get('cache-control'),/no-store/);
});
test('existing prepaid editor access still works independently of the subscription path',async()=>{
 assert.equal((await fixture({grant:pass}).request()).status,200);
});
for (const [label, subscription] of Object.entries({
 free:null, trial:{...paid,status:'trialing'}, revoked:{...paid,status:'canceled'},
 unpaid:{...paid,status:'unpaid'}, expired:{...paid,period_end:new Date(epoch).toISOString()},
 'other user':{...paid,user_id:other}, 'other plan':{...paid,plan:'plus_month'},
})) test(label+' does not reach the protected recipe',async()=>{
 const x=fixture({subscription});assert.equal((await x.request()).status,403);assert.equal(x.reads(),0);
});
test('entitlement is rechecked after loading a recipe near expiration',async()=>{
 let time=epoch;
 const x=fixture({subscription:paid,clock:()=>time,load:()=>{time=Date.parse(expiry);return recipe}});
 assert.equal((await x.request()).status,403);
});
test('closed VIP flag still blocks subscribers',async()=>{
 assert.equal((await fixture({subscription:paid,enabled:false}).request()).status,403);
});
test('checkout cannot open without customer cancellation configured and ToS accepted in Stripe',()=>{
 const shared = readFileSync(new URL('../supabase/functions/_shared/qa-vip-subscription.ts',import.meta.url),'utf8');
 const gate = readFileSync(new URL('../supabase/functions/qa-editor-checkout/index.ts',import.meta.url),'utf8');
 assert.match(gate,/vipConfig\(\)\?\.livemode===true && vipPortalConfigured\(\)/);
 assert.match(shared,/'consent_collection\[terms_of_service\]':'required'/);
 assert.match(shared,/\.eq\('user_id',uid\)\.eq\('plan','vip_month'\)/);
 assert.match(shared,/session\.customer !== customer/);
});
test('server grants require an actually paid invoice and disregard duplicate and revoked payment state',()=>{
 const end=Date.parse(expiry)/1000;
 const sub={id:'sub_fixture',livemode:true,status:'active',customer:'cus_fixture',latest_invoice:'in_fixture',
 metadata:{kind:'vip_subscription',plan:'vip_month',user_id:user},
 items:{has_more:false,data:[{quantity:1,price:{id:VIP_PRICE_ID,currency:'czk',unit_amount:10000,recurring:{interval:'month',interval_count:1}}}]},
 current_period_end:end};
 const invoice={id:'in_fixture',livemode:true,subscription:sub.id,customer:sub.customer,status:'paid',
 currency:'czk',amount_paid:10000,charge:'ch_fixture',lines:{has_more:false,data:[{type:'subscription',price:{id:VIP_PRICE_ID},period:{end}}]}};
 const charge={id:'ch_fixture',livemode:true,customer:sub.customer,paid:true,status:'succeeded',currency:'czk',amount:10000,amount_refunded:0};
 const auth=()=>vipSubscriptionState(sub,invoice,charge,VIP_PRICE_ID,epoch);
 const grant=auth();assert.ok(grant);assert.equal(grant.status,'active');
 assert.equal(grant.period_end,expiry);assert.deepEqual(auth(),grant);
 assert.equal(vipSubscriptionState(sub,invoice,{...charge,amount_refunded:10000},VIP_PRICE_ID,epoch)?.status,'unpaid');
 assert.equal(vipSubscriptionState({...sub,status:'canceled'},invoice,charge,VIP_PRICE_ID,epoch)?.status,'canceled');
 for (const status of ['past_due','incomplete','paused','trialing']) {
  assert.equal(vipSubscriptionState({...sub,status},invoice,charge,VIP_PRICE_ID,epoch)?.status,'unpaid');
 }
 assert.equal(vipSubscriptionState(sub,{...invoice,status:'open'},charge,VIP_PRICE_ID,epoch)?.status,'unpaid');
 assert.equal(vipSubscriptionState(sub,{...invoice,id:'in_previous'},charge,VIP_PRICE_ID,epoch)?.status,'unpaid');
 assert.equal(vipSubscriptionState(sub,invoice,{...charge,amount_refunded:1},VIP_PRICE_ID,epoch)?.status,'unpaid');
 assert.equal(vipSubscriptionState(sub,invoice,{...charge,disputed:true},VIP_PRICE_ID,epoch)?.status,'unpaid');
 assert.equal(vipSubscriptionState(sub,invoice,charge,VIP_PRICE_ID,Date.parse(expiry))?.status,'unpaid');

 assert.equal(vipSubscriptionState({...sub,livemode:false},invoice,charge,VIP_PRICE_ID,epoch),null);
});
