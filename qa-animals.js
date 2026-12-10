/* QA Studio AI PRO – realisticky editor scen v2.0
   Cil: 50–100 skutecne odlisnych fotografii v tematicke kategorii. 4 zdarma v kategorii; ostatní PRO/VIP.
   Fotografie jsou exter. inspiracni podklady; placene odemykani overuje server.
   Cesky UI, desktop + mobil, Canvas PNG / MediaRecorder WebM.
*/
(()=>{'use strict';
if(document.getElementById('qaSceneLib'))return;
const nav=document.querySelector('.nav');if(!nav)return;
const ROOT='https://naxotlqvimewbfowxwmw.supabase.co';
const KEY='sb_publishable_F4L1g58JH7TtFbt9P8xQkg__C8g71oL';
const picIds={
winter:['photo-1457269449834-928af64c684d','photo-1483728642387-6c3bdd6c93e5','photo-1510798831971-661eb04b3739'],
weather:['photo-1470071459604-3b5ec3a7fe05','photo-1500530855697-b586d89ba3ee','photo-1441974231531-c6227db76b6e'],
forest:['photo-1441974231531-c6227db76b6e','photo-1473448912268-2022ce9509d8','photo-1511497584788-876760111969'],
mountain:['photo-1464822759023-fed622ff2c3b','photo-1501785888041-af3ef285b470','photo-1493246507139-91e8fad9978e'],
sea:['photo-1518837695005-2083093ee35b','photo-1507525428034-b723cf961d3e','photo-1475924156734-496f6cac6ec1'],
city:['photo-1519501025264-65ba15a82390','photo-1480714378408-67cf0d13bc1b','photo-1514565131-fce0801e5785'],
space:['photo-1419242902214-272b3f66ee7a','photo-1534447677768-be436bb09401','photo-1519681393784-d120267933ba'],
fantasy:['photo-1470770841072-f978cf4d019e','photo-1470071459604-3b5ec3a7fe05','photo-1464822759023-fed622ff2c3b'],
animals:['photo-1514888286974-6c03e2ca1dba','photo-1543466835-00a7907e9de1','photo-1473448912268-2022ce9509d8'],
people:['photo-1534528741775-53994a69daeb','photo-1500648767791-00dcc994a43e','photo-1524504388940-b1c1722653e1'],
christmas:['photo-1512389142860-9c449e58a543','photo-1482517967863-00e15c9b44be','photo-1510798831971-661eb04b3739'],
film:['photo-1500534623283-312aade485b7','photo-1500534314209-a25ddb2bd429','photo-1501854140801-50d01698950b'],
water:['photo-1433086966358-54859d0ed716','photo-1470770841072-f978cf4d019e','photo-1501785888041-af3ef285b470'],
architecture:['photo-1519501025264-65ba15a82390','photo-1510798831971-661eb04b3739','photo-1480714378408-67cf0d13bc1b'],
cars:["photo-1503376780353-7e6692767b70","photo-1493238792000-8113da705763","photo-1507136566006-cfc505b114fc"],
motorbikes:["photo-1558981806-ec527fa84c39","photo-1568772585407-9361f9bf3a87","photo-1558980664-10e7170b5f1f"],
trucks:["photo-1519003722824-194d4455a60c","photo-1486262715619-67b85e0b08d3","photo-1532635042-a6f6ad4745f9"],
aircraft:["photo-1436491865332-7a61a109cc05","photo-1474302770737-173ee21bab63","photo-1556388158-158ea5ccacbd"],
boats:["photo-1544551763-46a013bb70d5","photo-1567899378494-47b22a2ae96a","photo-1502005229762-cf1b2da7c5d6"],
homes:["photo-1600585154340-be6161a56a0c","photo-1600596542815-ffad4c1539a9","photo-1600607687939-ce8a6c25118c"],
interiors:["photo-1600607687920-4e2a09cf159d","photo-1600210492486-724fe5c67fb0","photo-1616486338812-3dadae4b4ace"],
products:["photo-1541643600914-78b084683601","photo-1608571423902-eed4a5ad8108","photo-1523275335684-37898b6baf30"],
fashion:["photo-1483985988355-763728e1935b","photo-1539109136881-3be0616acf4b","photo-1525507119028-ed4c629a60a3"],
beauty:["photo-1596462502278-27bfdc403348","photo-1522335789203-aabd1fc54bc9","photo-1608248543803-ba4f8c70ae0b"],
food:["photo-1546069901-ba9599a7e63c","photo-1512621776951-a57141f2eefd","photo-1565299624946-b28f40a0ae38"],
technology:["photo-1518770660439-4636190af475","photo-1519389950473-47ba0277781c","photo-1550751827-4bd374c3f58b"],
sports:["photo-1517649763962-0c623066013b","photo-1461896836934-ffe607ba8211","photo-1571019613454-1cb2f99b2d8b"],
flowers:["photo-1490750967868-88aa4486c946","photo-1468327768560-75b778cbb551","photo-1508615070457-7baeba4003ab"],
jewelry:["photo-1611652022419-a9419f74343d","photo-1515562141207-7a88fb7ce338","photo-1605100804763-247f67b3557e"],
office:["photo-1497366811353-6870744d04b2","photo-1497366754035-f200968a6e72","photo-1524758631624-e2822e304c36"],
construction:["photo-1504307651254-35680f356dfd","photo-1487958449943-2429e8be8625","photo-1517581177682-a085bb7ffb15"],
travel:["photo-1488646953014-85cb44e25828","photo-1469474968028-56623f02e42e","photo-1533105079780-92b9be482077"],
art:["photo-1541961017774-22349e4a1262","photo-1513364776144-60967b0f800f","photo-1579783902614-a3fb3927b6a5"],
gaming:["photo-1593305841991-05c297ba4575","photo-1535223289827-42f1e9919769","photo-1612287230202-1ff1d85d1bdf"],
farm:["photo-1500382017468-9049fed747ef","photo-1501004318641-b39e6451bec6"]
};
const cats=[
{id:'winter',name:'Zimní scény',subjects:['Zasněžené údolí','Lesní samota','Horská zima','Mrazivé ráno','Polární krajina','Tichá noc'],fx:['snow','blizzard','fog','snow','frost','sparkle']},
{id:'weather',name:'Počasí a atmosféra',subjects:['Zimní bouře','Příchozí mlha','Déšť v dálce','Noční sněžení','Sluneční paprsky','Dramatická obloha'],fx:['rain','snow','fog','blizzard','dust','lightning']},
{id:'forest',name:'Lesy a divočina',subjects:['Hluboký prales','Lesní stezka','Zlatý les','Mlžné stromy','Pohádkový háj','Přírodní rezervace'],fx:['fog','fireflies','rain','dust','snow','sunrays']},
{id:'mountain',name:'Hory a krajiny',subjects:['Vysoké štíty','Alpské panorama','Jezero v horách','Zimní hřeben','Východ slunce','Divočina'],fx:['snow','fog','sunrays','dust','blizzard','rain']},
{id:'sea',name:'Moře a pláže',subjects:['Oceán za úsvitu','Bouře na pobřeží','Tropický ostrov','Tajemná pláž','Slaný vítr','Měsíční příliv'],fx:['rain','fog','sparkle','dust','sunrays','rain']},
{id:'city',name:'Města a ulice',subjects:['Noční metropole','Déšť v ulicích','Světla města','Zimní náměstí','Film noir','Neonové ulice'],fx:['rain','fog','snow','sparkle','dust','rain']},
{id:'space',name:'Vesmír a galaxie',subjects:['Hvězdná noc','Mléčná dráha','Kosmická mlhovina','Měsíční krajina','Nekonečný vesmír','Nebeský prach'],fx:['sparkle','dust','fog','sparkle','fireflies','dust']},
{id:'fantasy',name:'Fantasy a dobrodružství',subjects:['Tajemné jezero','Kouzelný les','Mystický portál','Ztracený svět','Dračí obloha','Noční legenda'],fx:['fog','fireflies','sparkle','snow','dust','sunrays']},
{id:'animals',name:'Skutečná zvířata',subjects:['Kočičí portrét','Psí dobrodružství','Zvíře v lese','Pohled do divočiny','Zimní společník','Zvířata v dešti'],fx:['snow','sunrays','fog','rain','fireflies','dust']},
{id:'people',name:'Lidé a postavy',subjects:['Filmový portrét','Zimní cestovatel','Noční poutník','Postava v dešti','Heroický záběr','Módní scéna'],fx:['sunrays','snow','fog','rain','sparkle','dust']},
{id:'christmas',name:'Vánoce a svátky',subjects:['Štědrý večer','Sněhové vločky','Vánoční světla','Zimní chalupa','Noc splněných přání','Novoroční nálada'],fx:['snow','sparkle','snow','blizzard','fireflies','frost']},
{id:'film',name:'Filmové efekty',subjects:['Dramatická scéna','Zlatá hodinka','Akční sekvence','Tajemná atmosféra','Retro snímek','Filmové finále'],fx:['dust','sunrays','rain','fog','sparkle','snow']},
{id:'water',name:'Voda a vodopády',subjects:['Horský vodopád','Jezero v mlze','Kapky deště','Vlhký prales','Tyrkysová hladina','Podvečerní jezero'],fx:['rain','fog','sparkle','sunrays','dust','rain']},
{id:'architecture',name:'Místa a architektura',subjects:['Historické centrum','Romantický dům','Moderní město','Zimní náměstí','Noční stavba','Tajemná pevnost'],fx:['snow','fog','rain','sparkle','sunrays','dust']},
{id:"cars",name:"Auta a supersporty",subjects:["Luxusní supersport","Sportovní kupé","Jízda po silnici","Klasický veterán","Noční tuning","Auto při západu slunce"],fx:["sunrays","sparkle","rain","dust","fog","sunrays"]},
{id:"motorbikes",name:"Motorky a skútry",subjects:["Sportovní motorka","Cestovní motocykl","Motorka v garáži","Retro motocykl","Jízda na silnici","Městský skútr"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"trucks",name:"Kamiony a těžká technika",subjects:["Nákladní souprava","Stavební stroj","Silniční doprava","Rypadlo na stavbě","Průmyslový náklad","Technika v terénu"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"aircraft",name:"Letadla a letectví",subjects:["Dopravní letadlo","Let v oblacích","Letištní ranvej","Soukromý letoun","Letadlo při západu","Letecká fotografie"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"boats",name:"Lodě a jachty",subjects:["Luxusní jachta","Plachetnice","Přístav při západu","Loď na moři","Motorový člun","Pobřežní plavba"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"homes",name:"Domy a nemovitosti",subjects:["Moderní dům","Vila s bazénem","Rodinné bydlení","Architektura domu","Chalupa v přírodě","Luxusní terasa"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"interiors",name:"Interiéry a design",subjects:["Moderní obývák","Elegantní kuchyně","Luxusní ložnice","Minimalistický byt","Hotelový interiér","Designová pracovna"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"products",name:"Produkty a reklama",subjects:["Produktové studio","Reklama na parfém","Detail hodinek","Stylový obal","E-shop produkt","Luxusní produkt"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"fashion",name:"Móda a outfity",subjects:["Módní editorial","Streetwear","Elegantní outfit","Módní kampaň","Portrét modelky","Luxusní styl"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"beauty",name:"Kosmetika a beauty",subjects:["Pleťová péče","Kosmetická reklama","Make-up detail","Spa zážitek","Přírodní kosmetika","Beauty produkt"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"food",name:"Jídlo a gastronomie",subjects:["Food fotografie","Zdravé jídlo","Pizza zblízka","Kavárenská scéna","Luxusní restaurace","Čerstvé suroviny"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"technology",name:"Technologie a AI",subjects:["Počítačový hardware","Moderní pracoviště","Technologické světlo","Robotika a AI","Vývoj aplikací","Budoucnost techniky"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"sports",name:"Sport a fitness",subjects:["Sportovní výkon","Atletická dráha","Fitness studio","Týmový sport","Horský běh","Dynamický pohyb"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"flowers",name:"Květiny a dekorace",subjects:["Jarní kytice","Květinový detail","Zahradní aranžmá","Dekorace na stůl","Romantické růže","Barevné květy"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"jewelry",name:"Šperky a hodinky",subjects:["Zlatý šperk","Elegantní náhrdelník","Luxusní hodinky","Prsten zblízka","Produktový detail","Šperkařská reklama"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"office",name:"Kanceláře a byznys",subjects:["Moderní kancelář","Pracovní schůzka","Kreativní studio","Business prostor","Týmová spolupráce","Startup atmosféra"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"construction",name:"Stavby a průmysl",subjects:["Stavební projekt","Moderní architektura","Průmyslový závod","Stavba domu","Řemeslná práce","Stavební fotografie"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"travel",name:"Cestování a hotely",subjects:["Cestovatelská výprava","Výhled do přírody","Prázdninový resort","Hotelový pokoj","Dobrodružná cesta","Městský pobyt"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"art",name:"Umění a kreativita",subjects:["Abstraktní obraz","Umělecký ateliér","Galerie a výstava","Barvy a textura","Designérská práce","Kreativní plakát"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"gaming",name:"Hry a gaming",subjects:["Herní počítač","LED herní prostor","Futuristická scéna","Herní ovladač","E-sport","Digitální atmosféra"],fx:["sunrays","sparkle","dust","fog","rain","sunrays"]},
{id:"farm",name:"Farma a venkov",subjects:["Zemědělský venkov","Traktor na poli","Hospodářská zvířata","Sklizeň","Život na statku","Venkovský podvečer"],fx:["sunrays","dust","fog","rain","sunrays","sparkle"]}
];
const looks=['Přirozené světlo','Kino HDR','Zlatá hodina','Měsíční noc','Studený film','Dramatický kontrast','Jemná mlha','Luxusní detail','Filmový noir','Vzdušná perspektiva','Teplý podvečer','Tajemná modř'];
const fxNames={snow:'Jemné sněžení',blizzard:'Silná vánice',rain:'Realistický déšť',fog:'Pohyblivá mlha',frost:'Mrazivý závoj',sparkle:'Světelné jiskry',dust:'Částečky v protisvětle',fireflies:'Světlušky',sunrays:'Sluneční paprsky',lightning:'Bouřka'};
const sceneList=[],usedPhotoIDs=new Set(),perCategory=new Map();
const is4K=(w,h)=>Math.max(Number(w)||0,Number(h)||0)>=3840&&Math.min(Number(w)||0,Number(h)||0)>=2160;
const count4K=id=>sceneList.filter(t=>t.cat===id&&is4K(t.width,t.height)).length;
function addPhoto(cat,photo,title,credit=null,photoFull=null,width=0,height=0){
 if(!photo||usedPhotoIDs.has(photo)||((perCategory.get(cat.id)||0)>=72))return false;
 const n=perCategory.get(cat.id)||0;perCategory.set(cat.id,n+1);usedPhotoIDs.add(photo);
 sceneList.push({id:cat.id+'-img-'+String(n+1).padStart(3,'0'),
 cat:cat.id,catName:cat.name,subject:cat.subjects[n%6],look:looks[Math.floor(n/6)%looks.length],
 fx:cat.fx[n%6],photo,photoFull,credit,width,height,pro:n>=4,idx:n,name:title||cat.subjects[n%6]});
 return true;
}
for(const cat of cats)picIds[cat.id].forEach((p,i)=>addPhoto(cat,p,cat.subjects[i]));
const photoUrl=(id,width)=>(id.startsWith('https://')||id.startsWith('./assets/photos/'))?id:('https://images.unsplash.com/'+id+'?auto=format&fit=crop&w='+width+'&q=85');
let selected=sceneList[0],activeCat='all',filter='all',query='',visible=70,only4K=false,photo=null,photoFailed=false,photoToken=0,customBackground=true;
let effects=[],density=65,wind=16,caption='',captionColor='#ffffff',overlayItems=[],selectedOverlay=-1,isPro=false,licensePromise=null,recording=false,mediaRecorder=null,recTimer=null;
const style=document.createElement('style');
style.textContent='#qaSceneLib{color:#f0f4ff;font-family:system-ui,Arial,sans-serif}#qaSceneLib *{box-sizing:border-box}'+
'#qaSceneLib button,#qaSceneLib input,#qaSceneLib select{font:inherit}#qaSceneLib .qsl-head{background:linear-gradient(120deg,#1b1741,#131f39 70%,#131729);border:1px solid #4d4975;border-radius:18px;padding:20px;margin:10px 0 14px}'+
'#qaSceneLib h2{margin:0 0 8px;font-size:23px}#qaSceneLib .qsl-sub{color:#b8c7e4;line-height:1.5;font-size:13px}#qaSceneLib .qsl-count{font-weight:750;color:#e0d0ff}'+
'#qaSceneLib .qsl-toolbar{display:flex;gap:9px;flex-wrap:wrap;margin:12px 0}#qaSceneLib input[type=search],#qaSceneLib input[type=text],#qaSceneLib select{padding:10px 12px;border:1px solid #4b5274;border-radius:10px;background:#10172d;color:white;min-width:130px;max-width:100%}'+
'#qaSceneLib input[type=search]{flex:1;min-width:210px}#qaSceneLib button{cursor:pointer;color:#fff;border:1px solid #535c80;background:#242b4c;border-radius:10px;padding:10px 12px}#qaSceneLib button:hover{border-color:#bc9dff}#qaSceneLib button:disabled{opacity:.48;cursor:not-allowed}#qaSceneLib .qsl-primary{background:linear-gradient(120deg,#6b39ca,#8451db);border-color:#9b6bf0;font-weight:750}'+
'#qaSceneLib .qsl-cats{display:flex;gap:8px;overflow:auto;padding:5px 0 12px;scrollbar-width:thin}#qaSceneLib .qsl-cats button{white-space:nowrap;font-size:12px}#qaSceneLib .qsl-cats button.active{background:#653dae;border-color:#bb87ff}'+
'#qaSceneLib .qsl-layout{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(310px,.95fr);gap:16px}#qaSceneLib .qsl-gallery{min-width:0}#qaSceneLib .qsl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:10px}'+
'#qaSceneLib .qsl-card{padding:0;overflow:hidden;text-align:left;background:#182137;min-width:0;border-radius:12px}#qaSceneLib .qsl-card.active{outline:2px solid #ba8bff}#qaSceneLib .qsl-thumb{height:114px;display:block;background:linear-gradient(145deg,#24344e,#15152f);background-position:center;background-size:cover;position:relative}'+
'#qaSceneLib .qsl-pill{font-size:10px;position:absolute;right:7px;top:7px;background:#151527db;padding:4px 7px;border-radius:7px}#qaSceneLib .qsl-pill.pro{background:#ad7819e8;color:#fff}#qaSceneLib .qsl-cardname{padding:9px;font-size:11px;line-height:1.35;min-height:49px}'+
'#qaSceneLib .qsl-editor{background:#111a2d;border:1px solid #47516d;border-radius:15px;padding:13px;min-width:0;align-self:start;position:sticky;top:7px}#qaSceneLib canvas{display:block;width:100%;aspect-ratio:16/9;border-radius:10px;background:linear-gradient(145deg,#1a2342,#101828);touch-action:none;cursor:grab}'+
'#qaSceneLib .qsl-tools{display:flex;gap:7px;flex-wrap:wrap;padding:10px 0}#qaSceneLib .qsl-tools label{font-size:12px;color:#cbd8ee;display:flex;align-items:center;gap:5px}#qaSceneLib .qsl-tools input[type=range]{max-width:110px}#qaSceneLib .qsl-effects{display:flex;gap:7px;flex-wrap:wrap;padding:8px 0}#qaSceneLib .qsl-effects button{font-size:11px;padding:7px 8px}#qaSceneLib .qsl-effects button.active{border-color:#ceafff;background:#4c367b}'+
'#qaSceneLib .qsl-bottom{border-top:1px solid #394663;padding-top:10px;margin-top:9px}#qaSceneLib .qsl-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:9px 0}#qaSceneLib .qsl-note{font-size:11px;line-height:1.5;color:#b5c1d7}#qaSceneLib .qsl-status{font-size:12px;line-height:1.5;color:#dfd4ff;min-height:24px;white-space:pre-wrap}'+
'#qaSceneLib .qsl-row input[type=file]{max-width:100%;font-size:11px}#qaSceneLib .qsl-row .qsl-small{font-size:11px}#qaSceneLib .qsl-title{font-size:14px;margin:8px 0}#qaSceneLib .qsl-badge{color:#dfc37b;font-size:11px;font-weight:700}'+
'@media(max-width:850px){#qaSceneLib .qsl-layout{grid-template-columns:1fr}#qaSceneLib .qsl-editor{position:static;order:-1}#qaSceneLib .qsl-grid{grid-template-columns:repeat(2,minmax(0,1fr))}#qaSceneLib h2{font-size:19px}}';
document.head.append(style);
const button=document.createElement('button');button.dataset.tab='qaSceneLib';button.type='button';button.textContent='▦ Unikátní šablony';const before=nav.querySelector('[data-tab="saved"]');before?nav.insertBefore(button,before):nav.append(button);
const section=document.createElement('section');section.id='qaSceneLib';section.className='tab';
section.innerHTML=[
'<div class="qsl-head"><h2>Realistické scény, pozadí a počasí</h2>',
'<div class="qsl-sub">35 tematických kategorií fotopředloh. <strong class="qsl-count" id="qslRealCount">Načítám fotografie…</strong>. První 4 v každé kategorii zdarma; ostatní odemkne PRO nebo VIP bez dalšího poplatku za šablonu. Fotografie jsou vizuální podklady; skutečný sníh, déšť a mlha se animují přímo v editoru. Nahraj vlastní fotografie a průhledné PNG lidí či zvířat.</div></div>',
'<button type="button" id="qaPhotoBack">Editor / Export</button><div class="qsl-cats" id="qslCategories"></div>',
'<div class="qsl-toolbar"><input type="search" id="qslSearch" placeholder="Hledej: auta, motorky, domy, jídlo, vánoce…">',
'<select id="qslTier"><option value="all">Všechny varianty</option><option value="free">Zdarma</option><option value="pro">PRO – náhled</option></select>',
'<select id="qslQuality" aria-label="Kvalita / Quality"><option value="all">Všechna rozlišení</option><option value="4k">Pouze 4K</option></select>',
'<select id="qslGenre"><option value="all">Všechna počasí</option></select></div>',
'<div class="qsl-layout"><div class="qsl-gallery"><div id="qslResults" class="qsl-sub"></div><div id="qslGrid" class="qsl-grid"></div><div class="qsl-row"><button id="qslMore">Zobrazit další scény</button></div></div>',
'<div class="qsl-editor"><strong id="qslTitle" class="qsl-title">Editor</strong> <span id="qslTierMark" class="qsl-badge"></span>',
'<canvas id="qslCanvas" width="960" height="540" aria-label="Animovaný náhled scény"></canvas><p id="qslCredit" class="qsl-note"></p>',
'<div class="qsl-tools"><label>Formát <select id="qslRatio"><option value="16:9">16:9 šířka</option><option value="9:16">9:16 TikTok</option><option value="1:1">1:1 čtverec</option></select></label><label>Hustota <input id="qslDensity" type="range" min="5" max="100" value="65"></label><label>Vítr <input id="qslWind" type="range" min="-70" max="70" value="16"></label></div>',
'<div class="qsl-sub">Přidej nebo odeber atmosférické efekty:</div><div id="qslEffects" class="qsl-effects"></div>',
'<div class="qsl-bottom"><div class="qsl-row"><label class="qsl-small">Vlastní pozadí <input type="file" id="qslBgUpload" accept="image/*"></label><button id="qslOriginalBg">Vrátit původní pozadí</button></div><div class="qsl-row"><label class="qsl-small" for="qslUpload">Postava / zvíře v PNG</label><input type="file" accept="image/png,image/webp,image/jpeg" id="qslUpload"></div>',
'<div class="qsl-row"><button id="qslGrow">Zvětšit objekt</button><button id="qslShrink">Zmenšit objekt</button><button id="qslRemove">Odebrat objekt</button></div>',
'<div class="qsl-row"><input type="text" id="qslCaption" placeholder="Nadpis do scény (volitelný)" maxlength="90"><input type="color" id="qslTextColor" value="#ffffff" aria-label="Barva nadpisu"></div>',
'<div class="qsl-row"><button class="qsl-primary" id="qslPng">Export PNG</button><button class="qsl-primary" id="qslVideo">Video WebM</button><button id="qslSave">Projekt JSON</button></div>',
'<div class="qsl-row"><button id="qslUnlock">Ověřit PRO licenci</button><span id="qslLicense" class="qsl-note">PRO/VIP varianty lze prohlížet, export vyžaduje aktivní licenci.</span></div>',
'<div class="qsl-status" role="status" id="qslStatus">Vyber scénu. Efekty jsou skutečně animované, ne jen statická miniatura.</div>',
'<p class="qsl-note">Zdarma: 4 varianty/kategorie, 1280×720 PNG a krátké video. PRO: ostatní kombinace, více souběžných efektů, až 3840×2160 PNG a video dle výkonu zařízení. Výstup 4K znamená rozlišení plátna, nikoli záruku detailu zdrojové fotografie. Video vyžaduje podporu MediaRecorder. Do jedné scény můžeš zdarma vložit až 20 vlastních PNG objektů, včetně hotových lidí a zvířat z knihovny. Pro přirozené vyříznutí postavy použij průhledné PNG/WebP. Samotné šablony nejsou AI generováním.</p>',
'<p class="qsl-note">Fotografie se načítají z veřejné fotoknihovny jako podklady pro kreativní scény. Před komerčním použitím ověř licenci zvolených podkladů a práva osob. Zpoplatněny jsou funkce kompozice, ne prodej cizích fotografií. Platby zatím nejsou zapnuté.</p>',
'</div></div>'].join('');
const anchor=document.querySelector('#pricing')||document.querySelector('#saved');anchor?anchor.before(section):nav.after(section);
const q=(s)=>section.querySelector(s),can=q('#qslCanvas'),ctx=can.getContext('2d',{alpha:false});
const status=(s)=>{q('#qslStatus').textContent=s};
const URL_REVOKE=new Set();
function backgroundFor(t,w){return photoUrl(t.photo,w)}
function bgGradient(context,w,h,t){let g=context.createLinearGradient(0,0,w,h);g.addColorStop(0,t&&t.cat==='christmas'?'#473948':'#1a3655');g.addColorStop(.5,'#20304a');g.addColorStop(1,'#0c1228');context.fillStyle=g;context.fillRect(0,0,w,h)}
function loadBg(t,width=2400){let token=++photoToken;photo=null;photoFailed=false;customBackground=false;status('Načítám fotografické pozadí…');const img=new Image();img.crossOrigin='anonymous';img.onload=()=>{if(token!==photoToken)return;photo=img;status('Pozadí připravené. Vyzkoušej sníh, déšť, mlhu a vrstvy.')};img.onerror=()=>{if(token!==photoToken)return;photoFailed=true;status('Fotografické pozadí se nenačetlo. Funguje náhradní pozadí a vlastní PNG; můžeš zkusit další šablonu.')};img.src=backgroundFor(t,width)}
function cover(context,img,w,h,move){const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;let scale=Math.max(w/iw,h/ih)*1.025;let sw=iw*scale,sh=ih*scale;context.drawImage(img,(w-sw)/2+Math.sin(move/9000)*w*.006,(h-sh)/2+Math.cos(move/12000)*h*.006,sw,sh)}
function seeded(i,s){let n=Math.sin(i*12.9898+s*78.233)*43758.5453;return n-Math.floor(n)}
function particleLayer(context,w,h,kind,ms,strength){const motion=ms/1000,amount=Math.max(15,Math.round(165*strength/100*(w/960)**.12));
context.save();
if(kind==='fog'||kind==='frost'){for(let i=0;i<9;i++){const yy=seeded(i,2)*h,xx=((seeded(i,6)+motion*.002*(i%2?1:-1))%1+1)%1*w;let rad=h*(.20+seeded(i,8)*.45);let grad=context.createRadialGradient(xx,yy,0,xx,yy,rad);grad.addColorStop(0,'rgba(226,234,245,'+(kind==='fog'?.11:.15)*strength/70+')');grad.addColorStop(1,'rgba(226,234,245,0)');context.fillStyle=grad;context.fillRect(xx-rad,yy-rad,rad*2,rad*2)}}
if(kind==='snow'||kind==='blizzard'||kind==='frost'){let total=kind==='blizzard'?amount*2:amount;for(let i=0;i<total;i++){let depth=.35+seeded(i,14)*1.9,speed=(kind==='blizzard'?75:18)*depth,dx=(motion*wind*.7*depth);let x=((seeded(i,17)*w+dx)%w+w)%w,y=((seeded(i,11)*h+motion*speed)%h+h)%h,r=(.6+seeded(i,19)*2.4)*depth*w/960;context.fillStyle='rgba(244,249,255,'+(.29+seeded(i,20)*.65)+')';context.beginPath();context.arc(x,y,r,0,Math.PI*2);context.fill();if(kind==='blizzard'&&i%4===0){context.strokeStyle='rgba(239,247,255,.25)';context.lineWidth=Math.max(1,r*.5);context.beginPath();context.moveTo(x,y);context.lineTo(x-w*.023,y-h*.015);context.stroke()}}}
if(kind==='rain'){for(let i=0;i<amount*2;i++){let d=.5+seeded(i,11)*2,x=((seeded(i,17)*w+motion*wind*.6*d)%w+w)%w,y=((seeded(i,12)*h+motion*260*d)%h+h)%h;context.strokeStyle='rgba(204,228,255,'+(.12+.32*seeded(i,8))+')';context.lineWidth=Math.max(.5,1.5*d*w/960);context.beginPath();context.moveTo(x,y);context.lineTo(x-wind*.1*d,y+12*d*h/540);context.stroke()}}
if(kind==='sparkle'||kind==='fireflies'||kind==='dust'||kind==='sunrays'){if(kind==='sunrays'){let lg=context.createLinearGradient(0,0,w*.8,h);lg.addColorStop(0,'rgba(255,223,151,'+.20*strength/60+')');lg.addColorStop(.5,'rgba(255,224,157,.02)');lg.addColorStop(1,'rgba(255,200,140,0)');context.fillStyle=lg;context.beginPath();context.moveTo(w*.08,0);context.lineTo(w*.56,0);context.lineTo(w, h);context.lineTo(w*.42,h);context.closePath();context.fill()}let count=kind==='dust'?amount:Math.round(amount*.45);for(let i=0;i<count;i++){let x=((seeded(i,30)*w+Math.sin(motion*.5+i)*9)%w+w)%w,y=((seeded(i,21)*h-Math.sin(motion*.42+i*2)*12)%h+h)%h,r=(kind==='fireflies'?1.8:kind==='dust'?.9:1.3)+seeded(i,3)*2;context.globalAlpha=(.25+.65*Math.abs(Math.sin(motion*(.5+seeded(i,18))+i)));context.fillStyle=kind==='fireflies'?'#ffe98c':kind==='dust'?'#dfd4c1':'#ffffff';context.beginPath();context.arc(x,y,r*w/960,0,Math.PI*2);context.fill()}context.globalAlpha=1}
if(kind==='lightning'&&Math.sin(motion*1.8)> .985){context.fillStyle='rgba(230,237,255,.36)';context.fillRect(0,0,w,h)}
context.restore()}
function weatherSet(){return effects.length?effects:['snow']}
function tone(context,w,h,look){context.save();if(look===3||look===8||look===11){context.fillStyle='rgba(3,11,36,.32)';context.fillRect(0,0,w,h)}else if(look===2||look===10){context.fillStyle='rgba(255,160,58,.08)';context.fillRect(0,0,w,h)}else if(look===4){context.fillStyle='rgba(38,113,183,.10)';context.fillRect(0,0,w,h)}let grd=context.createRadialGradient(w/2,h/2,w*.1,w/2,h/2,w*.76);grd.addColorStop(0,'rgba(0,0,0,0)');grd.addColorStop(1,'rgba(0,0,0,'+(look===8?.58:.34)+')');context.fillStyle=grd;context.fillRect(0,0,w,h);context.restore()}
let sceneDuration=6;
function motionPose(item,ms){
 const type=item.motion||'still',speed=item.speed??1,power=item.power??.65,t=ms/1000*speed,phase=t*Math.PI*2,range=item.range??.24;
 let dx=0,dy=0,angle=0;
 if(type==='walk'){dx=Math.sin(t*.85)*range*power;dy=-Math.abs(Math.sin(phase))*.014*power;angle=Math.sin(phase)*.025*power}
 if(type==='jump')dy=-Math.abs(Math.sin(phase*.5))*.18*power;
 if(type==='dance'){dx=Math.sin(phase*.5)*.055*power;dy=-Math.abs(Math.sin(phase))*.035*power;angle=Math.sin(phase*.5)*.22*power}
 if(type==='float'){dy=Math.sin(phase*.35)*.07*power;angle=Math.sin(phase*.35)*.035*power}
 if(type==='wave')angle=Math.sin(phase)*.04*power;
 return {dx,dy,angle,phase,power,type};
}
function drawDemo(c,size,pose){
 const {phase,power,type}=pose,step=type==='walk'?Math.sin(phase)*.6*power:type==='dance'?Math.sin(phase)*.4*power:0;
 c.save();c.scale(size/180,size/180);c.translate(0,-5);c.lineCap='round';c.lineJoin='round';
 function limb(x,y,len,angle,lower,colour,width){c.save();c.translate(x,y);c.rotate(angle);c.strokeStyle=colour;c.lineWidth=width;c.beginPath();c.moveTo(0,0);c.lineTo(0,len);c.stroke();c.translate(0,len);c.rotate(lower);c.beginPath();c.moveTo(0,0);c.lineTo(0,len);c.stroke();c.restore()}
 limb(-12,25,23,step,.12+Math.max(0,-step), '#283a58',13);limb(12,25,23,-step,.12+Math.max(0,step),'#40597e',13);
 limb(-22,-19,19,-.38-step,.1,'#d6a47c',10);limb(22,-19,19,type==='wave'?-2.6+Math.sin(phase)*.38*power:.38+step,type==='wave'?.55:0,'#e6b78f',10);
 c.fillStyle='#d5a64c';c.beginPath();c.roundRect(-24,-30,48,57,14);c.fill();c.fillStyle='#e7b88f';c.beginPath();c.arc(0,-49,21,0,Math.PI*2);c.fill();c.fillStyle='#443329';c.beginPath();c.arc(0,-55,21,Math.PI,Math.PI*2);c.fill();c.fillStyle='#273140';c.beginPath();c.arc(-7,-48,2,0,Math.PI*2);c.arc(7,-48,2,0,Math.PI*2);c.fill();c.strokeStyle='#875344';c.lineWidth=1.8;c.beginPath();c.arc(0,-44,7,.2,Math.PI-.2);c.stroke();c.restore();
}
function draw(context,w,h,ms){context.clearRect(0,0,w,h);if(customBackground){context.fillStyle='#08090d';context.fillRect(0,0,w,h);}else bgGradient(context,w,h,selected);if(photo)cover(context,photo,w,h,ms);if(!customBackground)tone(context,w,h,Math.floor(selected.idx/6));for(const item of overlayItems){if(!item.demo&&(!item.img||!item.img.complete))continue;let size=w*item.scale,ratio=item.demo?1:(item.img.naturalHeight||1)/(item.img.naturalWidth||1);const pose=motionPose(item,ms);context.save();context.translate(w*(item.x+pose.dx),h*(item.y+pose.dy));context.rotate((item.rotation||0)+pose.angle);context.globalAlpha=Number.isFinite(item.opacity)?item.opacity:1;if(item.demo)drawDemo(context,size,pose);else context.drawImage(item.img,-size/2,-size*ratio/2,size,size*ratio);context.restore()}
for(let i=0;i<effects.length;i++)particleLayer(context,w,h,effects[i],ms,density*(i>0?.65:1));
if(caption){let fs=Math.round(w*.041);context.font='700 '+fs+'px system-ui,sans-serif';context.textAlign='center';context.textBaseline='middle';context.shadowColor='rgba(0,0,0,.8)';context.shadowBlur=fs*.34;context.fillStyle=captionColor;context.fillText(caption,w*.5,h*.88,w*.9);context.shadowBlur=0}if(selected.pro&&!isPro&&!customBackground){context.save();context.fillStyle='rgba(0,0,0,.3)';context.fillRect(0,0,w,h);context.translate(w*.5,h*.49);context.rotate(-.23);context.font='900 '+Math.max(20,Math.round(w*.085))+'px system-ui';context.textAlign='center';context.lineWidth=Math.max(3,w*.012);context.strokeStyle='rgba(18,12,38,.85)';context.strokeText('PRO / VIP · NÁHLED',0,0,w*.9);context.fillStyle='rgba(255,255,255,.76)';context.fillText('PRO / VIP · NÁHLED',0,0,w*.9);context.restore();}}
let previewPlaying=false,previewStart=0,previewTime=0,lastFrame=0;function frame(ts){if(section.classList.contains('active')&&ts-lastFrame>30){if(previewPlaying)previewTime=(ts-previewStart)%(sceneDuration*1000);draw(ctx,can.width,can.height,previewTime);lastFrame=ts}requestAnimationFrame(frame)}requestAnimationFrame(frame);
const effectBox=q('#qslEffects');Object.keys(fxNames).forEach(kind=>{let b=document.createElement('button');b.textContent=fxNames[kind];b.dataset.fx=kind;b.onclick=()=>{if(effects.includes(kind)){effects=effects.filter(x=>x!==kind)}else{if(effects.length>= (isPro?3:1)){status('Více souběžných efektů je funkce PRO. Ověř licenci.');return}effects.push(kind)}syncEffects()};effectBox.append(b)});
function syncEffects(){effectBox.querySelectorAll('button').forEach(b=>{const active=effects.includes(b.dataset.fx);b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))})}
function select(t){selected=t;effects=[t.fx];q('#qslTitle').textContent=t.name;q('#qslTierMark').textContent=t.pro?'PRO / VIP – ukázka':'ZDARMA';q('#qslTierMark').style.color=t.pro?'#dfc37b':'#9df2ce';q('#qslCaption').value='';caption='';syncEffects();loadBg(t);const credit=q('#qslCredit');credit.replaceChildren();if(t.credit){const a=document.createElement('a');a.href=t.credit.source;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Fotografie: '+t.credit.author+' · '+t.credit.license;credit.append(a)}else credit.textContent='Původní fotografický podklad; ověř podmínky využití.';renderCards()}
function filtered(){return sceneList.filter(t=>(!only4K||is4K(t.width,t.height))&&(activeCat==='all'||(activeCat==='living'?['animals','people','fantasy'].includes(t.cat):t.cat===activeCat))&&(filter==='all'||(filter==='pro'?t.pro:!t.pro))&&(!q('#qslGenre').value||q('#qslGenre').value==='all'||t.fx===q('#qslGenre').value)&&(!query||(t.name+' '+t.catName+' '+fxNames[t.fx]).toLocaleLowerCase('cs-CZ').includes(query)))}
window.qaPhotoCatalog=()=>sceneList.map(t=>({id:t.id,category:t.cat,title:t.name,thumb:photoUrl(t.photo,440),pro:t.pro,width:t.width,height:t.height,is4K:is4K(t.width,t.height)}));
function fullPreview(t){const d=document.createElement('dialog');d.className='qa4KPreview';const top=document.createElement('div');const title=document.createElement('strong');title.textContent=t.name;const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Close preview');close.onclick=()=>d.close();top.append(title,close);const note=document.createElement('p');note.textContent='Načítám originál / Loading original…';const img=new Image();img.alt=t.name;img.decoding='async';img.onload=()=>{note.textContent=img.naturalWidth+' × '+img.naturalHeight+' px'+(is4K(img.naturalWidth,img.naturalHeight)?' · 4K':' · not 4K');};img.onerror=()=>{note.textContent='Originál nelze načíst / Original unavailable';};img.src=t.photoFull||photoUrl(t.photo,3840);d.append(top,note,img);d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal()}
function renderCards(){window.dispatchEvent(new Event('qa:catalog-updated'));let result=filtered(),grid=q('#qslGrid');grid.replaceChildren();result.slice(0,visible).forEach(t=>{let b=document.createElement('button');b.className='qsl-card'+(t.id===selected.id?' active':'');b.type='button';let thumb=document.createElement('div');thumb.className='qsl-thumb';thumb.style.backgroundImage='linear-gradient(0deg,rgba(0,0,0,.35),transparent 58%),url("'+photoUrl(t.photo,440)+'")';let pill=document.createElement('span');pill.className='qsl-pill'+(t.pro?' pro':'');pill.textContent=t.pro?'PRO':'ZDARMA';thumb.append(pill);let name=document.createElement('div');name.className='qsl-cardname';name.textContent=t.name+' · '+fxNames[t.fx];if(is4K(t.width,t.height)){const mark=document.createElement('small');mark.className='qa4KMark';mark.textContent='4K · '+t.width+' × '+t.height;name.append(mark)}b.append(thumb,name);b.onclick=()=>{section.classList.remove('qaFullPhotoLibrary');select(t);q('#qslCanvas')?.scrollIntoView({block:'start',behavior:'smooth'});};const wrap=document.createElement('div');wrap.className='qaPhotoTile';wrap.append(b);if(is4K(t.width,t.height)){const preview=document.createElement('button');preview.type='button';preview.className='qa4KOpen';preview.textContent='4K náhled / Preview';preview.onclick=()=>fullPreview(t);wrap.append(preview)}grid.append(wrap)});q('#qslResults').textContent='Zobrazeno '+Math.min(result.length,visible)+' z '+result.length+' jedinečných fotografií';q('#qslRealCount').textContent=sceneList.length+' skutečně různých fotografií';if(only4K&&activeCat!=='all')q('#qslResults').textContent=count4K(activeCat)+' / 50 4K · '+Math.min(result.length,visible)+' zobrazeno / shown';q('#qslMore').hidden=result.length<=visible&&activeCat==='all';q('#qslMore').textContent=visible>=result.length?'Načíst další unikátní fotografie':'Zobrazit další fotografie'}

const photoSearch={
winter:'snow mountains trees winter',weather:'thunderstorm storm clouds rain',
forest:'forest nature woodland landscape',mountain:'alpine mountain snow landscape',
sea:'beach ocean tropical island',city:'city street skyline architecture',
space:'astronomy stars nebula milky way',fantasy:'misty forest fog landscape',
animals:'cat dog horse bird wildlife animal photograph',people:'portrait person photography',
christmas:'christmas tree decorations lights',film:'cinematic film landscape lighting',
water:'waterfall river lake landscape',architecture:'building architecture castle town',
cars:"supercar sports car road vintage automotive photography",
motorbikes:"motorcycle motorbike classic motorbike photography",
trucks:"truck lorry construction excavator commercial vehicle",
aircraft:"airplane aviation aircraft airport sky photograph",
boats:"yacht sailboat luxury boat marina harbour photography",
homes:"modern house villa real estate exterior architecture",
interiors:"modern interior design living room luxury kitchen bedroom",
products:"product photography commercial product studio still life",
fashion:"fashion editorial clothing outfits street style runway",
beauty:"beauty cosmetic skincare makeup product commercial",
food:"food photography restaurant cooking delicious meals",
technology:"technology electronics robotics artificial intelligence hardware",
sports:"fitness sports athlete stadium running athletic exercise",
flowers:"flowers floral bouquet botanical decorations",
jewelry:"jewelry watch necklace ring gemstones product photography",
office:"office business workplace creative coworking workspace",
construction:"construction site building industrial machinery builders",
travel:"travel holiday luxury hotel resort destination",
art:"art abstract painting artist studio gallery creativity",
gaming:"gaming esports computer video games setup gamer",
farm:"farm agriculture tractor farming countryside photograph"
};
const photoLoading=new Set(),photoDone=new Set(),photoOffset=new Map(),usedImageHashes=new Set();
function plainText(html){
 const d=document.createElement('div');d.innerHTML=String(html||'');
 return (d.textContent||'').replace(/\s+/g,' ').trim().slice(0,95)
}
function titleFromFile(title){return String(title||'').replace(/^File:/,'').replace(/\.[^/.]+$/,'').replace(/_/g,' ').slice(0,85)}
async function fetchUnique(cat){
 if(!cat||photoLoading.has(cat.id)||photoDone.has(cat.id)||count4K(cat.id)>=50||(perCategory.get(cat.id)||0)>=72)return;
 photoLoading.add(cat.id);
 try{
  const offset=photoOffset.get(cat.id)||0;
  const par=new URLSearchParams({
   action:'query',generator:'search',gsrsearch:photoSearch[cat.id],
   gsrnamespace:'6',gsrlimit:'50',gsroffset:String(offset),
   prop:'imageinfo',iiprop:'url|size|mime|sha1|extmetadata',iiurlwidth:'1600',
   format:'json',formatversion:'2',origin:'*'
  });
  const res=await fetch('https://commons.wikimedia.org/w/api.php?'+par.toString(),{mode:'cors'});
  if(!res.ok)throw Error('Knihovna fotografií: HTTP '+res.status);
  const result=await res.json();
  if(result.error)throw Error(result.error.info||'Commons API chyba');
  const pages=(result.query&&result.query.pages)||[];
  let added=0;
  for(const page of pages){
   const img=page.imageinfo&&page.imageinfo[0],meta=img&&img.extmetadata;
   if(!img||!meta||img.mime!=='image/jpeg'||!img.thumburl||!is4K(img.width,img.height)||img.sha1&&usedImageHashes.has(img.sha1))continue;
   if(/logo|drawing|painting|cartoon|illustration|map|diagram|advertisement|poster|flag|screenshot|icon/i.test(page.title))continue;
   const license=plainText(meta.LicenseShortName&&meta.LicenseShortName.value);
   if(!/^(CC0|Public domain|PD\b|PDM\b)/i.test(license))continue;
   // CC BY-SA is excluded because derivative commercial distribution requires share-alike compliance.
   if(/share.?alike|BY-SA/i.test(license))continue;
   const author=plainText(meta.Artist&&meta.Artist.value)||'Wikimedia Commons';
   const title=titleFromFile(page.title);
   const source='https://commons.wikimedia.org/wiki/'+encodeURIComponent(page.title.replace(/ /g,'_'));
   if(addPhoto(cat,img.thumburl,title,{author,source,license},img.url,img.width,img.height)){added++;if(img.sha1)usedImageHashes.add(img.sha1)}
   if(count4K(cat.id)>=50||(perCategory.get(cat.id)||0)>=72)break;
  }
  photoOffset.set(cat.id,Number(result.continue?.gsroffset)||offset+50);
  if(!result.continue||!result.continue.gsroffset||(perCategory.get(cat.id)||0)>=72)photoDone.add(cat.id);
  if(added)renderCards();
  if(activeCat===cat.id)status(added?'Přidáno '+added+' jiných fotografií. Každá fotografie má vlastní zdroj a licenci.':'V tomto hledání nejsou další ověřené fotografie. Je možné zkusit novou stránku výsledků.');
 }catch(err){if(activeCat===cat.id)status('Některé fotografie se nepodařilo načíst: '+err.message+'. Dostupné karty zůstávají v knihovně.')}
 finally{photoLoading.delete(cat.id)}
}
async function loadStudioPhotos(){try{const response=await fetch('./assets/photos/manifest.json',{cache:'no-cache'});if(!response.ok)return;const data=await response.json();if(!Array.isArray(data.assets))return;const seen=new Set();for(const x of data.assets){const cat=cats.find(c=>c.id===x.category);if(!cat||typeof x.id!=='string'||seen.has(x.id)||typeof x.file!=='string'||!(/^[a-z0-9][a-z0-9/_.-]*\\.(webp|png|jpg|jpeg)$/i.test(x.file))||x.file.includes('..'))continue;seen.add(x.id);const path='./assets/photos/'+x.file;addPhoto(cat,path,String(x.name||x.id).slice(0,85),{author:'QA Studio AI PRO',source:path,license:'QA Studio original asset'},path,Number(x.width)||0,Number(x.height)||0)}renderCards()}catch{}}
async function fill4K(cat){if(!cat)return;for(let page=0;page<8;page++){if(activeCat!==cat.id||!only4K||count4K(cat.id)>=50||photoDone.has(cat.id)||photoLoading.has(cat.id))break;await fetchUnique(cat);if(page<7)await new Promise(r=>setTimeout(r,300));}renderCards()}
let filling=false;
async function loadBackgroundCatalog(){
 if(filling)return;
 filling=true;
 // Incremental catalog discovery: do not claim 1008 pictures until 1008 distinct files actually exist.
 for(const cat of cats){await fetchUnique(cat)}
 filling=false;
}

q('#qaPhotoBack').onclick=()=>section.classList.remove('qaFullPhotoLibrary');
const catsBar=q('#qslCategories');[{id:'all',name:'Všechna pozadí'}].concat(cats).forEach(c=>{let b=document.createElement('button');b.textContent=c.name;b.dataset.cat=c.id;b.onclick=()=>{activeCat=c.id;visible=70;catsBar.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));renderCards();if(c.id==='all')loadBackgroundCatalog();else if(c.id==='living')cats.filter(x=>['animals','people','fantasy'].includes(x.id)).forEach(x=>fetchUnique(x));else if(only4K)fill4K(c);else fetchUnique(c)};catsBar.append(b)});catsBar.firstChild.classList.add('active');
window.addEventListener('qa:use-gallery-image',event=>{
 const image=event.detail&&event.detail.image;
 if(typeof image!=='string'||!image.startsWith('data:image/png;base64,')||image.length>15000000)return;
 const name=String(event.detail.name||'Fotografická předloha').slice(0,90);
 const free=sceneList.find(t=>!t.pro);if(free)selected=free;
 effects=['sunrays'];syncEffects();
 q('#qslTitle').textContent=name;
 q('#qslTierMark').textContent='VLASTNÍ PŘEDLOHA';
 q('#qslTierMark').style.color='#9df2ce';
 q('#qslCredit').textContent='Předloha vybraná z galerie uživatele.';
 const token=++photoToken;
 photo=null;photoFailed=false;
 const im=new Image();
 im.onload=()=>{if(token!==photoToken)return;photo=im;customBackground=true;status('Fotografie vložena do editoru. Přidej text, počasí nebo další objekty.');};
 im.onerror=()=>{if(token!==photoToken)return;photoFailed=true;status('Obrázek z galerie se nepodařilo převést do editoru.');};
 im.src=image;
});
window.addEventListener('qa:open-category',event=>{const id=String(event.detail?.category||'');if(event.detail?.quality==='4k'){only4K=true;q('#qslQuality').value='4k'}const match=Array.from(catsBar.querySelectorAll('button[data-cat]')).find(b=>b.dataset.cat===id);if(!match)return;q('#qslSearch').value='';query='';q('#qslTier').value='all';filter='all';q('#qslGenre').value='all';match.click();});
const genre=q('#qslGenre');Object.keys(fxNames).forEach(k=>{let o=document.createElement('option');o.value=k;o.textContent=fxNames[k];genre.append(o)});
q('#qslQuality').onchange=e=>{only4K=e.target.value==='4k';visible=50;renderCards();if(only4K&&activeCat!=='all')fill4K(cats.find(c=>c.id===activeCat))};
q('#qslTier').onchange=e=>{filter=e.target.value;visible=70;renderCards()};genre.onchange=()=>{visible=70;renderCards()};q('#qslSearch').oninput=e=>{query=e.target.value.toLocaleLowerCase('cs-CZ').trim();visible=70;renderCards()};q('#qslMore').onclick=()=>{visible+=70;renderCards();if(activeCat==='all')loadBackgroundCatalog();else if(activeCat==='living')cats.filter(x=>['animals','people','fantasy'].includes(x.id)).forEach(x=>fetchUnique(x));else if(only4K)fill4K(cats.find(x=>x.id===activeCat));else fetchUnique(cats.find(x=>x.id===activeCat))};
q('#qslDensity').oninput=e=>density=Number(e.target.value);q('#qslWind').oninput=e=>wind=Number(e.target.value);
q('#qslRatio').onchange=e=>{const p=e.target.value.split(':').map(Number);can.width=p[0]>p[1]?960:540;can.height=Math.round(can.width*p[1]/p[0]);can.style.aspectRatio=p[0]+'/'+p[1]};
function exportDims(){const p=q('#qslRatio').value;return p==='9:16'?(isPro?[2160,3840]:[720,1280]):p==='1:1'?(isPro?[2160,2160]:[1080,1080]):(isPro?[3840,2160]:[1280,720])}
q('#qslCaption').oninput=e=>caption=e.target.value;q('#qslTextColor').oninput=e=>captionColor=e.target.value;
q('#qslBgUpload').onchange=e=>{const f=e.target.files&&e.target.files[0];if(!f)return;if(!f.type.startsWith('image/')||f.size>20000000){status('Zvol obrázek do 20 MB.');return}const url=URL.createObjectURL(f);const im=new Image();im.onload=()=>{photoToken++;photo=im;customBackground=true;status('Vlastní fotografie vložena jako pozadí.')};im.onerror=()=>status('Pozadí se nepodařilo otevřít.');im.src=url;e.target.value=''};
// The stage and downloaded scene must use the same local background.
window.addEventListener('qa:scene-background',({detail:file})=>{
 if(!(file instanceof Blob)||!file.type.startsWith('image/'))return;
 const token=++photoToken,url=URL.createObjectURL(file),img=new Image();
 img.onload=()=>{URL.revokeObjectURL(url);if(token!==photoToken)return;photo=img;customBackground=true;};
 img.onerror=()=>URL.revokeObjectURL(url);
 img.src=url;
});
q('#qslOriginalBg').onclick=()=>loadBg(selected);
q('#qslUpload').onchange=e=>{let f=e.target.files&&e.target.files[0];if(!f)return;if(!f.type.startsWith('image/')||f.size>14e6){status('Použij PNG, WebP nebo JPG do 14 MB.');e.target.value='';return}if(overlayItems.length>=20){status('Maximum je 20 jednotlivých objektů v jedné scéně.');return}const u=URL.createObjectURL(f);URL_REVOKE.add(u);let im=new Image();im.onload=()=>{overlayItems.push({img:im,x:.5,y:.54,scale:.34,url:u});selectedOverlay=overlayItems.length-1;syncObjectControls();status('Objekt přidán. Přetáhni jej prstem nebo myší přímo ve scéně.')};im.onerror=()=>{status('Nepodařilo se načíst obrázek.');URL.revokeObjectURL(u)};im.src=u;e.target.value=''};
window.addEventListener('qa:insert-cutout',e=>{
 const item=e.detail||{},blob=item.blob;
 if(item.timelineOnly||document.querySelector('.qaLocalVideoPreview #qpPlayer:not([hidden])'))return;
 if(!(blob instanceof Blob)){status('Objekt nemá platný PNG soubor.');return}
 if(overlayItems.length>=20){status('Ve scéně už je 20 objektů, odeber některý před vložením dalšího.');button.click();return}
 const url=URL.createObjectURL(blob);URL_REVOKE.add(url);
 const im=new Image();
 im.onload=()=>{
  const offset=((overlayItems.length%5)-2)*.075;
  overlayItems.push({img:im,x:Math.max(.12,Math.min(.88,.5+offset)),y:.54,scale:.3,url});
  selectedOverlay=overlayItems.length-1;syncObjectControls();
  button.click();status('Vloženo: '+String(item.name||'samostatné PNG')+'. Přetáhni objektem prstem a uprav jeho velikost. Použití hotového PNG nespotřebuje AI kredity.');
 };
 im.onerror=()=>{URL.revokeObjectURL(url);URL_REVOKE.delete(url);status('PNG objekt se nepodařilo vložit.')};
 im.src=url;
});
function resizeOverlay(a){if(selectedOverlay<0||!overlayItems[selectedOverlay]){status('Nejdřív vlož obrázek postavy nebo zvířete.');return}let item=overlayItems[selectedOverlay];item.scale=Math.max(.08,Math.min(.95,item.scale*a))}q('#qslGrow').onclick=()=>resizeOverlay(1.14);q('#qslShrink').onclick=()=>resizeOverlay(.87);
q('#qslShrink').insertAdjacentHTML('afterend','<button id="qslRotate" type="button">↻ Otočit</button><button id="qslFade" type="button">◐ Průhlednost</button><button id="qslForward" type="button">⬆ Vrstva vpřed</button><button id="qslBackward" type="button">⬇ Vrstva vzad</button>');
function selectedItem(){if(selectedOverlay<0||!overlayItems[selectedOverlay]){status('Nejdřív označ vložený objekt.');return null}return overlayItems[selectedOverlay];}
q('#qslRotate').onclick=()=>{const x=selectedItem();if(x)x.rotation=(x.rotation||0)+Math.PI/12};
q('#qslFade').onclick=()=>{const x=selectedItem();if(x)x.opacity=(x.opacity===undefined?1:x.opacity)<=.4?1:Math.max(.3,(x.opacity===undefined?1:x.opacity)-.2)};
q('#qslForward').onclick=()=>{const x=selectedItem();if(!x)return;const i=selectedOverlay;if(i>=overlayItems.length-1)return;overlayItems.splice(i,1);overlayItems.splice(i+1,0,x);selectedOverlay=i+1};
q('#qslBackward').onclick=()=>{const x=selectedItem();if(!x)return;const i=selectedOverlay;if(i<1)return;overlayItems.splice(i,1);overlayItems.splice(i-1,0,x);selectedOverlay=i-1};

q('#qslRemove').onclick=()=>{if(selectedOverlay<0||!overlayItems[selectedOverlay])return;let gone=overlayItems.splice(selectedOverlay,1)[0];if(gone.url){URL.revokeObjectURL(gone.url);URL_REVOKE.delete(gone.url)}selectedOverlay=overlayItems.length-1;syncObjectControls();status('Objekt odebrán.')};
let dragging=false;function coords(e){let r=can.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}}can.addEventListener('pointerdown',e=>{if(!overlayItems.length)return;let p=coords(e);let best=overlayItems.length-1;let dist=Infinity;overlayItems.forEach((item,i)=>{let d=(item.x-p.x)**2+(item.y-p.y)**2;if(d<dist){dist=d;best=i}});selectedOverlay=best;dragging=true;can.setPointerCapture(e.pointerId)});can.addEventListener('pointermove',e=>{if(!dragging||selectedOverlay<0)return;let p=coords(e),it=overlayItems[selectedOverlay];it.x=Math.max(0,Math.min(1,p.x));it.y=Math.max(0,Math.min(1,p.y))});['pointerup','pointercancel','lostpointercapture'].forEach(ev=>can.addEventListener(ev,()=>dragging=false));

const simple=document.createElement('div');simple.id='qaSimpleMotion';
simple.innerHTML='<div class="qaSceneActions"><button type="button" id="qaBlank">Čistá scéna / Blank scene</button><button type="button" id="qaDemo">+ Zkušební postava / Demo</button><button type="button" id="qaPlayScene">▶ Přehrát / Play</button><button type="button" id="qaStopScene">■ Stop</button></div><div class="qaMotionGrid"><label>Pohyb / Motion<select id="qaObjectMotion"><option value="still">Bez pohybu / Still</option><option value="walk">Chůze / Walk</option><option value="wave">Mávání / Wave</option><option value="jump">Skok / Jump</option><option value="dance">Tanec / Dance</option><option value="float">Vznášení / Float</option></select></label><label>Rychlost / Speed<input id="qaObjectSpeed" type="range" min=".25" max="2" step=".05" value="1"></label><label>Intenzita / Intensity<input id="qaObjectPower" type="range" min="0" max="1" step=".05" value=".65"></label><label>Délka / Duration<select id="qaSceneDuration"><option value="3">3 s</option><option value="6" selected>6 s</option><option value="10">10 s</option><option value="15">15 s</option></select></label></div><p class="qsl-note">Zkušební postava má pohyblivé končetiny. Vlastní PNG se pohybuje jako jedna vrstva; realistický pohyb končetin z fotografie vyžaduje AI.</p>';
can.insertAdjacentElement('afterend',simple);
const css=document.createElement('style');css.textContent='#qaSimpleMotion{padding:10px 0}#qaSimpleMotion .qaSceneActions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}#qaSimpleMotion .qaMotionGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:8px}#qaSimpleMotion label{display:grid;gap:4px;font-size:12px}#qaSimpleMotion input,#qaSimpleMotion select{width:100%;min-width:0;box-sizing:border-box}';document.head.append(css);
function syncObjectControls(){const it=overlayItems[selectedOverlay];q('#qaObjectMotion').value=it?.motion||'still';q('#qaObjectSpeed').value=it?.speed??1;q('#qaObjectPower').value=it?.power??.65;for(const id of ['qaObjectMotion','qaObjectSpeed','qaObjectPower'])q('#'+id).disabled=!it}
function sceneState(){window.dispatchEvent(new CustomEvent('qa:scene-state',{detail:previewPlaying}));q('#qaPlayScene').setAttribute('aria-pressed',String(previewPlaying))}
function startPreview(){if(!photo&&!overlayItems.length&&!effects.length&&!caption&&customBackground){status('Nejdřív vlož obrázek nebo objekt. / Add an image or object first.');return}previewStart=performance.now()-previewTime;previewPlaying=true;sceneState();status('Náhled se přehrává. / Preview playing.')}
function pausePreview(){previewPlaying=false;sceneState();status('Náhled pozastaven. / Preview paused.')}
function stopPreview(){previewPlaying=false;previewTime=0;sceneState();status('Náhled zastaven. / Preview stopped.')}
window.addEventListener('qa:scene-transport',e=>{if(e.detail==='play')startPreview();else if(e.detail==='pause')pausePreview();else if(e.detail==='stop')stopPreview()});
q('#qaBlank').onclick=()=>{photoToken++;photo=null;customBackground=true;effects=[];syncEffects();q('#qslTierMark').textContent='ZDARMA / FREE';q('#qslTitle').textContent='Vlastní scéna / Custom scene';status('Čisté pozadí připraveno. Přidej postavu nebo vlastní fotografii.')};
window.addEventListener('qa:clear-player',()=>{for(const item of overlayItems){if(item.url){URL.revokeObjectURL(item.url);URL_REVOKE.delete(item.url)}}overlayItems=[];selectedOverlay=-1;caption='';q('#qslCaption').value='';previewPlaying=false;previewTime=0;sceneState();q('#qaBlank').click();q('#qslCredit').textContent='';syncObjectControls();draw(ctx,can.width,can.height,0);});
q('#qaDemo').onclick=()=>{if(overlayItems.length>=20){status('Maximum 20 objektů.');return}overlayItems.push({demo:true,x:.5,y:.55,scale:.42,motion:'walk',speed:1,power:.65});selectedOverlay=overlayItems.length-1;syncObjectControls();startPreview()};
q('#qaPlayScene').onclick=startPreview;q('#qaStopScene').onclick=stopPreview;
for(const [id,key] of [['qaObjectMotion','motion'],['qaObjectSpeed','speed'],['qaObjectPower','power']])q('#'+id).oninput=e=>{const it=overlayItems[selectedOverlay];if(!it)return;it[key]=key==='motion'?e.target.value:Number(e.target.value);if(!previewPlaying)startPreview()};
q('#qaSceneDuration').onchange=e=>{sceneDuration=Number(e.target.value);previewTime=0;previewStart=performance.now()};
can.addEventListener('pointerdown',()=>syncObjectControls());
syncObjectControls();

async function checkLicense(){if(licensePromise)return licensePromise;licensePromise=(async()=>{try{let m=await import('https://esm.sh/@supabase/supabase-js@2.56.0');let client=m.createClient(ROOT,KEY);let s=await client.auth.getSession();let session=s.data&&s.data.session;if(!session){isPro=false;q('#qslLicense').textContent='Bez přihlášení · PRO uzamčeno';return false}let res=await fetch(ROOT+'/functions/v1/qa-template',{method:'POST',headers:{'Content-Type':'application/json','apikey':KEY,'Authorization':'Bearer '+session.access_token},body:JSON.stringify({action:'status'})});if(!res.ok)throw Error('ověření '+res.status);let data=await res.json();isPro=Boolean(data.plus||data.vip||data.is_admin);q('#qslLicense').textContent=isPro?'PRO licence ověřena':'PRO není aktivní – platby zatím vypnuté';return isPro}catch(e){isPro=false;q('#qslLicense').textContent='Ověření licence není dostupné';return false}finally{licensePromise=null}})();return licensePromise}
q('#qslUnlock').onclick=async()=>{status('Ověřuji licenci u serveru…');let ok=await checkLicense();status(ok?'PRO funkce byly ověřeny.':'PRO zůstává zamčené. Platby dosud nejsou aktivní; přihlášení najdeš v Účet / PREMIUM.');syncEffects()};
async function canExport(){await checkLicense();if(selected.pro&&!isPro&&!customBackground){status('Tato varianta je PRO. Můžeš ji vyzkoušet v náhledu. Export bude možný po aktivaci platby/licence.');return false}return true}
function download(blob,name){let url=URL.createObjectURL(blob);let a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),20000)}
async function sharpPhoto(width){if(customBackground||!selected||!selected.photo)return;if(photo&&photo.naturalWidth>=width*.85)return;return new Promise(resolve=>{let im=new Image();im.crossOrigin='anonymous';im.onload=()=>{photo=im;resolve()};im.onerror=()=>{status('Nepodařilo se načíst pozadí ve vyšším rozlišení; použiji dostupné.');resolve()};im.src=selected.photoFull&&width>=1800?selected.photoFull:backgroundFor(selected,width)})}
q('#qslPng').onclick=async()=>{if(!await canExport())return;let [w,h]=exportDims();status('Připravuji PNG '+w+'×'+h+'…');try{await sharpPhoto(w);let out=document.createElement('canvas');out.width=w;out.height=h;let oc=out.getContext('2d',{alpha:false});draw(oc,w,h,performance.now());let blob=await new Promise(res=>out.toBlob(res,'image/png'));if(!blob)throw Error('Prohlížeč odmítl vytvořit obrázek.');const name='qa-studio-'+selected.id+'-'+w+'x'+h+'.png';window.dispatchEvent(new CustomEvent('qa:export-ready',{detail:{blob,name}}));download(blob,name);status('Hotovo: PNG '+w+'×'+h+' bylo předáno prohlížeči ke stažení.')}catch(e){status('Export se nezdařil: '+e.message)}};
q('#qslVideo').onclick=async()=>{if(recording){status('Video se právě zaznamenává.');return}if(!await canExport())return;if(!HTMLCanvasElement.prototype.captureStream||!window.MediaRecorder){status('Tento prohlížeč nepodporuje export WebM. Použij export PNG nebo desktop Chrome/Firefox.');return}let [w,h]=exportDims();let out=document.createElement('canvas');out.width=w;out.height=h;let oc=out.getContext('2d',{alpha:false});let mime=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));if(!mime){status('WebM kodek není podporován. Použij PNG.');return}try{recording=true;q('#qslVideo').disabled=true;await sharpPhoto(w);let stream=out.captureStream(isPro?24:25);let chunks=[];let rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:isPro?16000000:4500000});mediaRecorder=rec;let start=performance.now(),limit=sceneDuration*1000;let raf=0;let loop=(now)=>{if(!recording)return;draw(oc,w,h,now-start);if(now-start>=limit){if(rec.state==='recording')rec.stop();return}raf=requestAnimationFrame(loop)};rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};rec.onerror=e=>status('Záznam videa se nezdařil.');rec.onstop=()=>{recording=false;cancelAnimationFrame(raf);stream.getTracks().forEach(t=>t.stop());q('#qslVideo').disabled=false;let blob=new Blob(chunks,{type:mime});if(blob.size){const name='qa-studio-'+selected.id+'.webm';window.dispatchEvent(new CustomEvent('qa:export-ready',{detail:{blob,name}}));download(blob,name);status('Video hotovo. WebM bylo předáno prohlížeči ke stažení.')}else status('Video je prázdné. Prohlížeč zřejmě nepodporuje zvolený export.')};rec.start(250);raf=requestAnimationFrame(loop);status('Zaznamenávám '+(limit/1000)+' s animace · '+w+'×'+h+'…')}catch(e){recording=false;q('#qslVideo').disabled=false;status('Video se nepodařilo vytvořit: '+e.message)}};
q('#qslSave').onclick=()=>{let p={app:'QA Studio AI PRO',format:'qa-scene-v2',preset:selected.id,effects,density,wind,caption,captionColor,overlays:overlayItems.map(x=>({x:x.x,y:x.y,scale:x.scale,motion:x.motion||'still',speed:x.speed??1,power:x.power??.65,demo:!!x.demo,rotation:x.rotation||0,opacity:x.opacity===undefined?1:x.opacity,notice:'Z důvodu soukromí není soubor obrázku uložen do JSON. Nahraj ho znovu.'}))};download(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}),'qa-projekt-'+selected.id+'.json');status('Projekt uložen jako JSON. Vložené soubory nejsou součástí exportu projektu.')};
button.onclick=()=>{document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t===section));nav.querySelectorAll('button').forEach(t=>t.classList.toggle('active',t===button));window.scrollTo({top:0,behavior:'smooth'})};
q('#qaBlank').click();renderCards();
// Load starter cards first; search licensed Commons extras only as visitors explore.
fetchUnique(cats[0]);
const chip=document.querySelector('.chip');if(chip&&/200 grafik|800 AI scén/.test(chip.textContent))chip.textContent='Fotografie bez opakování · vlastní zvířata a lidé · skutečně animované počasí';
for(const id of ['templates','luxury','christmas','collections']){const b=nav.querySelector('button[data-tab="'+id+'"]');if(b){b.hidden=true;b.style.display='none'}}
loadStudioPhotos();
})();
