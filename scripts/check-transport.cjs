const fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),assert=require('node:assert/strict');
const cache=new Map();
function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file);const m={exports:{}};cache.set(file,m.exports);new Function('require','module','exports',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText)(name=>name==='server-only'?{}:name==='@/lib/i18n/server'?{getServerLanguage:()=> 'en'}:name.startsWith('@/')?load('src/'+name.slice(2)+'.ts'):require(name),m,m.exports);cache.set(file,m.exports);return m.exports;}
(async()=>{
 const {estimateStepFare,currencyAt}=load('src/lib/transport-fares.ts');
 assert.equal(currencyAt({lat:35.68,lng:139.76},'KRW'),'JPY');
 assert.equal(estimateStepFare('TRANSIT',6000,'JPY','SUBWAY',{lat:35.68,lng:139.76}).amount,180);
 assert.equal(estimateStepFare('TRANSIT',10000,'JPY','SUBWAY',{lat:35.68,lng:139.76}).amount,210);
 assert.equal(estimateStepFare('TRANSIT',4000,'JPY','BUS',{lat:35.68,lng:139.76}).amount,210);
 assert.equal(estimateStepFare('DRIVE',1000,'JPY').amount,500);assert.equal(estimateStepFare('DRIVE',1000,'JPY').min,500);assert.equal(estimateStepFare('TRANSIT',4000,'JPY','BUS',{lat:35.68,lng:139.76}).min,210);
 assert.equal(estimateStepFare('DRIVE',1211,'JPY').amount,600);
 const {mapConcurrent}=load('src/lib/concurrency.ts');let active=0,peak=0;
 const values=await mapConcurrent([1,2,3,4,5,6,7],3,async n=>{active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,3));active--;return n*2;});
 assert.equal(peak,3);assert.deepEqual(values,[2,4,6,8,10,12,14]);
 let calls=0;
 global.fetch=async(_url,opts)=>{calls++;const mode=JSON.parse(opts.body).travelMode;return {ok:true,json:async()=>({routes:mode==='WALK'?[]:[{duration:'1200s',distanceMeters:6000,travelAdvisory:{transitFare:{currencyCode:'JPY',units:'0'}},legs:[{steps:[{travelMode:mode,distanceMeters:6000,staticDuration:'1200s',...(mode==='TRANSIT'?{transitDetails:{transitLine:{name:'Tokyo Metro',vehicle:{type:'SUBWAY'}}}}:{})}]}]}]})};};
 const {computeLeg}=load('src/lib/server/routes.ts');const a={name:'A',lat:35.68,lng:139.76},b={name:'B',lat:35.73,lng:139.80},date=new Date('2026-11-09T10:00:00Z');
 const legs=await Promise.all([computeLeg(a,b,date,'KRW','test'),computeLeg(a,b,date,'KRW','test')]);
 assert.equal(calls,3,'concurrent identical requests share three route calls');
 for(const leg of legs){assert.equal(leg.mode,'transit');assert.equal(leg.fare.currency,'JPY');assert.equal(leg.fare.amount,180);assert.ok(leg.steps[0].fare.amount>0);assert.ok(leg.alternatives.find(a=>a.mode==='taxi').fare.amount>0);}
 global.fetch=async()=>({ok:false,status:502});
 const fallback=await computeLeg({...a,lat:35.5},{...b,lat:35.7},date,'JPY','test');
 assert.equal(fallback.routeAvailable,false);assert.notEqual(fallback.mode,'walk');assert.ok(fallback.fare.amount>0);assert.ok(fallback.alternatives.find(a=>a.mode==='taxi').fare.amount>0);
 global.fetch=async(_url,opts)=>({ok:true,json:async()=>({routes:JSON.parse(opts.body).travelMode==='DRIVE'?[{duration:'1200s',distanceMeters:30000,legs:[{steps:[{travelMode:'DRIVE',distanceMeters:30000}]}]}]:[]})});
 const publicTransport=await computeLeg({...a,lat:35.4},{...b,lat:35.7},date,'JPY','test','transit');assert.equal(publicTransport.mode,'transit');assert.equal(publicTransport.routeAvailable,false);assert.ok(publicTransport.fare.amount>0);
 global.fetch=async()=>({ok:false,status:502});
 const unknown=await computeLeg({name:'NY1',lat:40.7,lng:-74},{name:'NY2',lat:40.8,lng:-74},date,'USD','test');assert.equal(unknown.cost,null);assert.equal(unknown.fare.source,'unknown');
 const taxi=await computeLeg(a,b,date,'KRW','test','taxi');assert.equal(taxi.mode,'taxi');assert.ok(taxi.cost>legs[0].cost);
 console.log('PASS operator-based fare estimates, zero-fare fallback, destination currency, shared route requests and bounded concurrency');
})().catch(e=>{console.error(e);process.exitCode=1;});
