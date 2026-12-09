import {VIP_PRICE_ID} from './qa-vip-subscription-policy.mjs';

const priceId = /^price_[A-Za-z0-9]+$/;
const portalId = /^bpc_[A-Za-z0-9]+$/;
const localDatabases = new Set(['http://kong:8000','http://127.0.0.1:54321','http://localhost:54321']);

export function vipEnvironment(read) {
 const sandbox = read('QA_VIP_MODE') === 'sandbox';
 if (sandbox && !localDatabases.has(String(read('SUPABASE_URL') || '').replace(/\/$/, ''))) return null;
 const value = (name) => read(name) || '';
 const mode = sandbox ? 'test' : 'live';
 const key = value(sandbox ? 'QA_VIP_STRIPE_TEST_KEY' : 'QA_EDITOR_STRIPE_LIVE_KEY');
 const price = sandbox ? value('QA_VIP_STRIPE_TEST_PRICE') : VIP_PRICE_ID;
 const portal = value(sandbox ? 'QA_VIP_TEST_PORTAL_CONFIGURATION' : 'QA_VIP_PORTAL_CONFIGURATION');
 const secret = value(sandbox ? 'QA_VIP_TEST_WEBHOOK_SECRET' : 'QA_EDITOR_LIVE_WEBHOOK_SECRET');
 if (!new RegExp((sandbox ? '^(sk|rk|rkcs)_' : '^(sk|rk)_') + mode + '_[A-Za-z0-9]+$').test(key) ||
     !priceId.test(price) || (sandbox && price === VIP_PRICE_ID)) return null;
 return {livemode:!sandbox,key,price,portal:portalId.test(portal)?portal:null,
  secret:secret.startsWith('whsec_')?secret:null, sessionId:new RegExp('^cs_' + mode + '_[A-Za-z0-9]+$')};
}
