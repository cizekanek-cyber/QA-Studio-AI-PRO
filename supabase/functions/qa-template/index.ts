import {userFrom,entitlement,assetPlan,json,preflight,respondError} from './_shared/qa.ts';
Deno.serve(async(req)=>{if(req.method==='OPTIONS')return preflight(req);if(req.method!=='POST')return json(req,{error:'Method not allowed'},405);
 try{const {user,db}=await userFrom(req);const body=await req.json();const access=await entitlement(db,user.id);
  const {data:grant,error}=await db.from('qa_editor_grants').select('expires_at')
   .eq('user_id',user.id).eq('plan','editor_month').eq('livemode',true)
   .eq('refunded',false).gt('expires_at',new Date().toISOString())
   .order('expires_at',{ascending:false}).limit(1).maybeSingle();
  if(error)throw Error('License query failed');
 const editorVip=Boolean(grant?.expires_at);
 if(body.action==='status')return json(req,{...access,plus:access.plus||editorVip,vip:access.vip||editorVip,tier:access.is_admin?'admin':editorVip?'vip':access.tier,plus_until:[access.plus_until,grant?.expires_at].filter(Boolean).sort().at(-1)??null,editor_vip_until:grant?.expires_at??null});
 if(body.action!=='asset'||typeof body.path!=='string')throw Error('Neplatná šablona');
 const tier=assetPlan(body.path);if(!editorVip&&!access.is_admin&&!access.plus&&!(tier==='christmas'&&access.christmas))return json(req,{error:'Nemáte aktivní licenci pro tuto šablonu'},403);
 const {data,error}=await db.storage.from('qa-premium').createSignedUrl(body.path,60);
 if(error||!data?.signedUrl)return json(req,{error:'Soubor zatím není dostupný'},404);
 return json(req,{url:data.signedUrl,expires_in:60});
 }catch(e){return respondError(req,e)}
});
