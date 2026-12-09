import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {createHmac} from 'node:crypto';
import {vipEnvironment} from '../supabase/functions/_shared/qa-vip-environment.mjs';
import {VIP_PRICE_ID} from '../supabase/functions/_shared/qa-vip-subscription-policy.mjs';
const sandbox = {
 QA_VIP_MODE:'sandbox', SUPABASE_URL:'http://kong:8000',
 QA_VIP_STRIPE_TEST_KEY:['sk','test','placeholder'].join('_'),
 QA_VIP_STRIPE_TEST_PRICE:'price_sandboxFixture',
 QA_VIP_TEST_PORTAL_CONFIGURATION:'bpc_sandboxFixture',
 QA_VIP_TEST_WEBHOOK_SECRET:['whsec','fixture'].join('_'), QA_VIP_SUBSCRIPTION_ENABLED:'true',
};
const read = env => key => env[key];
test('test credentials cannot unlock hosted Studio or mix with the live price',()=>{
 const env=vipEnvironment(read(sandbox));
 assert.equal(env.livemode,false);
 assert.equal(vipEnvironment(read({...sandbox,QA_VIP_STRIPE_TEST_KEY:['rkcs','test','placeholder'].join('_')})).livemode,false);
 assert.equal(vipEnvironment(read({QA_EDITOR_STRIPE_LIVE_KEY:['rkcs','live','placeholder'].join('_')})),null);
 assert.equal(env.sessionId.test('cs_live_fixture'),false);
 assert.equal(vipEnvironment(read({...sandbox,SUPABASE_URL:'https://staging.supabase.co'})),null);
 assert.equal(vipEnvironment(read({...sandbox,QA_VIP_STRIPE_TEST_PRICE:VIP_PRICE_ID})),null);
 assert.equal(vipEnvironment(read({...sandbox,QA_VIP_MODE:'live'})),null);
 assert.equal(vipEnvironment(read({...sandbox,QA_VIP_STRIPE_TEST_KEY:'sk_live_fixture'})),null);
});
test('real webhook HTTP handler processes signed simulated checkout, renewal, cancellation and refund',async()=>{
 const id='00000000-0000-4000-8000-000000000001', customer='cus_fixture';
 const now=Date.now(), end=Math.floor(now/1000)+3600, renewed=end+30*24*3600;
 const plan='vip_month', price=sandbox.QA_VIP_STRIPE_TEST_PRICE;
 const metadata={kind:'vip_subscription',user_id:id,plan};
 let row=null, webhook, expiry=end, stripeStatus='active', amountRefunded=0, newInvoice=false;
 const db={from(table){
  assert.equal(table,'qa_subscriptions');let matches=true;
  const query={select:()=>query,eq:(key,value)=>{matches&&=row?.[key]===value;return query},
   maybeSingle:async()=>({data:matches?row:null}),insert:async(value)=>{row={...value};return {}},
   update:(value)=>{query.select=async()=>matches?((row={...value}),{data:[row]}):{data:[]};return query}};
  return query;
 }};
 globalThis.qaBillingDb=db;
 globalThis.Deno={env:{get:k=>sandbox[k]},serve:fn=>{webhook=fn}};
 const origFetch=globalThis.fetch;
 globalThis.fetch=async input=>{
  const path=new URL(input).pathname, chargeId=newInvoice?'ch_renewed':'ch_fixture', invoiceId=newInvoice?'in_renewed':'in_fixture';
  const base={livemode:false,customer};
  if(path==='/v1/subscriptions/sub_fixture')return Response.json({...base,id:'sub_fixture',status:stripeStatus,
   metadata,current_period_end:expiry,latest_invoice:invoiceId,
   items:{has_more:false,data:[{quantity:1,price:{id:price,currency:'czk',unit_amount:10000,recurring:{interval:'month',interval_count:1}}}]}});
  if(path==='/v1/invoices/'+invoiceId)return Response.json({...base,id:invoiceId,subscription:'sub_fixture',
   status:'paid',currency:'czk',amount_paid:10000,charge:chargeId,lines:{has_more:false,
   data:[{type:'subscription',price:{id:price},period:{end:expiry}}]}});
  if(path==='/v1/charges/'+chargeId)return Response.json({...base,id:chargeId,invoice:invoiceId,paid:true,
   status:'succeeded',currency:'czk',amount:10000,amount_refunded:amountRefunded,refunded:amountRefunded>0});
  assert.fail('Unexpected Stripe call '+path);
 };
 const hook=registerHooks({resolve(spec,ctx,next){if(spec==='../_shared/qa.ts')return {
  url:'data:text/javascript,export const db=()=>globalThis.qaBillingDb',shortCircuit:true};
  return next(spec,ctx);
 }});
 try{
  await import('../supabase/functions/qa-editor-live-webhook/index.ts');
  const deliver=(type,object,{live=false,sign=true}={})=>{
   const body=JSON.stringify({type,livemode:live,data:{object}});
   const ts=Math.floor(Date.now()/1000);
   const mac=createHmac('sha256',sandbox.QA_VIP_TEST_WEBHOOK_SECRET).update(ts+'.'+body).digest('hex');
   return webhook(new Request('http://127.0.0.1:54321/webhook',{method:'POST',
    headers:sign?{'Stripe-Signature':'t='+ts+',v1='+mac}:{},body}));
  };
  const checkout={mode:'subscription',metadata,subscription:'sub_fixture'};
  assert.equal((await deliver('checkout.session.completed',checkout,{sign:false})).status,400);
  assert.equal((await deliver('checkout.session.completed',checkout,{live:true})).status,400);
  assert.equal(row,null);
  assert.equal((await deliver('checkout.session.completed',checkout)).status,200);
  assert.equal(row.status,'active');
  assert.equal(Date.parse(row.period_end),end*1000);
  expiry=renewed;newInvoice=true;
  assert.equal((await deliver('invoice.paid',{subscription:'sub_fixture'})).status,200);
  assert.equal(Date.parse(row.period_end),renewed*1000);
  amountRefunded=10000;
  assert.equal((await deliver('charge.refunded',{id:'ch_renewed',amount_refunded:10000})).status,200);
  assert.equal(row.status,'unpaid');
  assert.equal((await deliver('checkout.session.completed',checkout)).status,200);
  assert.equal(row.status,'unpaid');
  stripeStatus='canceled';
  assert.equal((await deliver('customer.subscription.deleted',{id:'sub_fixture',metadata})).status,200);
  assert.equal(row.status,'canceled');
 }finally{
  hook.deregister();globalThis.fetch=origFetch;delete globalThis.Deno;delete globalThis.qaBillingDb;
 }
});
test('confirmed ordinary account can open sandbox checkout without opening live sales',async()=>{
 const id='00000000-0000-4000-8000-000000000001';
 const user={id,email:'fixture@example.test',email_confirmed_at:'confirmed'};
 let checkout, contactedStripe=0;
 const env={...sandbox};
 globalThis.Deno={env:{get:k=>env[k]},serve:fn=>{checkout=fn}};
 globalThis.qaBillingVerifiedUser=user;
 globalThis.qaBillingDb={from(table){
  assert.equal(table,'qa_subscriptions'); const filters=[];
  return {select:()=>({eq(k,v){filters.push([k,v]);if(filters.length===1)return this;
   assert.deepEqual(filters,[['user_id',id],['plan','vip_month']]);return Promise.resolve({data:[]});
  }})};
 }};
 const origFetch=globalThis.fetch;
 globalThis.fetch=async (input,params)=>{
  contactedStripe++;
  assert.equal(new URL(input).pathname,'/v1/checkout/sessions');
  const body=new URLSearchParams(params.body);
  assert.equal(body.get('mode'),'subscription');
  assert.equal(body.get('line_items[0][price]'),env.QA_VIP_STRIPE_TEST_PRICE);
  assert.equal(body.get('subscription_data[metadata][user_id]'),id);
  assert.equal(body.get('consent_collection[terms_of_service]'),'required');
  return Response.json({livemode:false,mode:'subscription',id:'cs_test_fixture',url:'https://checkout.stripe.com/c/pay/fixture'});
 };
 const fakeQA=`
 export const SITE_URL='http://localhost:3000/';
 export const json=(_req,obj,status=200)=>Response.json(obj,{status});
 export const userFrom=async()=>({user:globalThis.qaBillingVerifiedUser,db:globalThis.qaBillingDb});
 export const preflight=()=>new Response(null,{status:204});
 export const isOwner=()=>false;
 export const entitlement=async()=>({is_admin:false});
 export const respondError=(_req,error)=>Response.json({error:error.message},{status:500});
 export const stripe=()=>{throw Error('Legacy checkout is not used');};
 `;
 const hook=registerHooks({resolve(spec,ctx,next){if(spec==='../_shared/qa.ts')return {
  url:'data:text/javascript,'+encodeURIComponent(fakeQA),shortCircuit:true};
  return next(spec,ctx);
 }});
 try{
  await import('../supabase/functions/qa-editor-checkout/index.ts');
  const call=(action,body={})=>checkout(new Request('http://127.0.0.1:54321/checkout',{
   method:'POST',body:JSON.stringify({action,...body})}));
  const session=await call('sandbox_buy');
  assert.equal(session.status,200);
  assert.deepEqual(await session.json(),{test_only:true,url:'https://checkout.stripe.com/c/pay/fixture',checkout_session_id:'cs_test_fixture'});
  assert.equal((await call('sandbox_status',{session_id:'cs_live_fixture'})).status,400);
  env.SUPABASE_URL='https://hosted.supabase.co';
  assert.equal((await call('sandbox_buy')).status,423);
  assert.equal(contactedStripe,1);
 }finally{
  hook.deregister();globalThis.fetch=origFetch;delete globalThis.Deno;delete globalThis.qaBillingDb;delete globalThis.qaBillingVerifiedUser;
 }
});
