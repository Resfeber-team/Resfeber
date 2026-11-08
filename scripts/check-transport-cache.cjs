// Unit test: the request handler uses mocked authentication, database and route provider.
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),assert=require('node:assert/strict');
let saved=null,writes=0,calls=0;
const trip={id:'11111111-1111-4111-8111-111111111111',currency:'JPY',destination:'Tokyo',dest_lat:35.68,dest_lng:139.76};
const markers=[{id:'a',name:'A',lat:35.68,lng:139.76},{id:'b',name:'B',lat:35.70,lng:139.78},{id:'c',name:'C',lat:35.72,lng:139.80}];
const items=markers.map(m=>({marker_id:m.id,time:'10:00'}));
const db={auth:{getUser:async()=>({data:{user:{id:'member'}}})},from(table){
 const data=()=>table==='trips'?trip:table==='markers'?markers:table==='schedule_items'?items:saved;
 const query={select(){return query;},eq(){return query;},order(){return query;},maybeSingle:async()=>({data:data()}),then(ok,bad){return Promise.resolve({data:data()}).then(ok,bad);},upsert(row){writes++;saved={id:'summary',...row};return query;},single:async()=>({data:data()})};return query;
}};
const modules=new Map();
function load(file){file=path.resolve(file);if(modules.has(file))return modules.get(file);const mod={exports:{}};modules.set(file,mod.exports);
 const req=name=>name==='server-only'?{}:name==='@/lib/supabase/server'?{createClient:()=>db}:name==='@/lib/server/directions'?{takeBudget:()=>true}:name==='@/lib/server/summary'?{templateSummary:()=> 'summary'}:name==='@/lib/server/routes'?{computeLeg:async(from,to,_date,currency,_key,mode)=>{calls++;return {from,to,mode,durationMin:10,distanceM:1000,cost:210,fare:{amount:210,currency,source:'estimate'},routeAvailable:false,steps:[],lines:[],alternatives:[],transfers:0,estimated:true};}}:name.startsWith('@/')?load('src/'+name.slice(2)+'.ts'):require(name);
 new Function('require','module','exports',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText)(req,mod,mod.exports);modules.set(file,mod.exports);return mod.exports;
}
(async()=>{
 const original=process.env.GOOGLE_MAPS_SERVER_KEY;process.env.GOOGLE_MAPS_SERVER_KEY='unit-test';
 try{
  const {POST}=load('src/app/api/transport/route.ts');
  const request=body=>new Request('http://local/api/transport',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const body={tripId:trip.id,date:'2026-11-09',mode:'transit'};
  assert.equal((await POST(request({...body,force:true}))).status,200);assert.equal(calls,2);assert.equal(writes,1);assert.equal(saved.route_json.preferredMode,'transit');
  const stamp=saved.created_at;
  assert.equal((await POST(request(body))).status,200);assert.equal(calls,2);assert.equal(writes,1);assert.equal(saved.created_at,stamp);
  await POST(request({...body,force:true}));assert.equal(calls,4);assert.equal(writes,2);
  markers[1].lat+=0.01;await POST(request(body));assert.equal(calls,6);assert.equal(writes,3);
  assert.equal((await POST(request(null))).status,400);
  console.log('PASS unchanged automatic requests reuse the result, manual refresh bypasses cache, changed stops invalidate it, null input is rejected');
 }finally{if(original===undefined)delete process.env.GOOGLE_MAPS_SERVER_KEY;else process.env.GOOGLE_MAPS_SERVER_KEY=original;}
})().catch(error=>{console.error(error);process.exitCode=1;});
