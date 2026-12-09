export const templateIds = Object.freeze([
 'reels-glow', 'reels-neon', 'reels-velvet',
 'square-editorial', 'square-gold', 'square-pop',
 'wide-horizon', 'wide-spotlight', 'wide-panorama',
 'arctic-signal', 'rose-hour', 'forest-film', 'velvet-night', 'amber-print', 'orchid-cover', 'tide-postcard', 'copper-studio', 'blue-atlas', 'rose-premiere', 'olive-journal', 'champagne-screen',
]);
const templates = new Set(templateIds);
export const vipPlan = 'editor_month';
const HEX = /^#[0-9a-f]{6}$/i;
const MARK = /^[A-Z0-9 -]{1,20}$/;
export function validateRecipe(value) {
 if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
 const {bg, ink, mark, x, y, w, h} = value;
 if (![bg, ink].every(color => typeof color === 'string' && HEX.test(color)) ||
     typeof mark !== 'string' || !MARK.test(mark) ||
     ![x, y, w, h].every(v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1) ||
     w < .1 || h < .1 || x + w > 1 || y + h > 1) return null;
 return {bg, ink, mark, x, y, w, h};
}

export function currentVipGrant(grant, userId, now) {
 return Boolean(grant && grant.user_id === userId && grant.plan === vipPlan &&
  grant.livemode === true && grant.refunded === false &&
  typeof grant.expires_at === 'string' && Date.parse(grant.expires_at) > now);
}

export function currentVipSubscription(subscription, userId, now) {
 return Boolean(subscription && subscription.user_id === userId && subscription.plan === 'vip_month' &&
  subscription.status === 'active' && typeof subscription.period_end === 'string' &&
  Date.parse(subscription.period_end) > now);
}

async function parseRequest(req) {
 if (!req.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return null;
 const reader = req.body?.getReader();
 if (!reader) return null;
 const decoder = new TextDecoder('utf-8', {fatal:true});
 let size = 0, text = '';
 try {
  for (;;) {
   const {done, value} = await reader.read();
   if (done) break;
   size += value.byteLength;
   if (size > 256) { void reader.cancel().catch(() => {}); return null; }
   text += decoder.decode(value, {stream:true});
  }
  text += decoder.decode();
  const data = JSON.parse(text);
  return data && typeof data === 'object' && !Array.isArray(data) &&
    Object.keys(data).length === 1 && typeof data.id === 'string' ? data : null;
 } catch { return null; }
 finally { reader.releaseLock(); }
}

/** Dependencies perform trusted server reads only. */
export function createTemplateHandler({origins, authenticate, isOwner, enabled, findGrant, findSubscription, loadRecipe, clock = Date.now}) {
 return async req => {
  const origin = req.headers.get('origin');
  const cors = origin && origins.has(origin);
  const headers = {
   'Cache-Control':'private, no-store, max-age=0',
   'X-Content-Type-Options':'nosniff',
   'Vary':'Origin',
   ...(cors ? {'Access-Control-Allow-Origin':origin} : {}),
  };
  const json = (body, status) => new Response(JSON.stringify(body), {status,headers:{
   ...headers,'Content-Type':'application/json; charset=utf-8'
  }});
  if (origin && !cors) return json({error:'origin_not_allowed'}, 403);
  if (req.method === 'OPTIONS') return new Response(null,{status:204,headers:{
   ...headers,'Access-Control-Allow-Methods':'POST, OPTIONS',
   'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info',
   'Access-Control-Max-Age':'300'
  }});
  if (req.method !== 'POST') return json({error:'method_not_allowed'}, 405);
  const token = req.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token || token.length > 8192) return json({error:'authentication_required'}, 401);
  try {
   const user = await authenticate(token);
   if (!user?.id || user.is_anonymous === true || !user.email_confirmed_at) {
    return json({error:'authentication_required'}, 401);
   }
   const data = await parseRequest(req);
   if (!data) return json({error:'invalid_request'}, 400);
   if (!templates.has(data.id)) return json({error:'template_not_found'}, 404);
   const owner = isOwner(user.id);
   let grant, subscription;
  const hasAccess = () => {
   const now = clock();
   return currentVipGrant(grant, user.id, now) || currentVipSubscription(subscription, user.id, now);
  };
   if (!owner) {
    if (!enabled()) return json({error:'vip_required'}, 403);
    const now = clock();
    grant = await findGrant(user.id, vipPlan, new Date(now).toISOString());
    // Check an existing pass first so the new subscription path cannot disrupt it.
    if (!hasAccess()) subscription = await findSubscription(user.id, new Date(clock()).toISOString());
    if (!hasAccess()) return json({error:'vip_required'}, 403);
   }
   const recipe = validateRecipe(await loadRecipe(data.id));
   if (!owner && (!enabled() || !hasAccess())) {
    return json({error:'vip_required'},403);
   }
   if (!recipe) return json({error:'template_unavailable'}, 503);
   return json({recipe},200);
  } catch {
   // Do not expose customer identifiers, auth errors, storage paths or recipe data.
   return json({error:'template_unavailable'},503);
  }
 };
}
