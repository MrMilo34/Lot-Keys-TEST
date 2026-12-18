// Single-publisher local validation only. No Google tokens, no public bind or disk storage.
const http=require('node:http');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {randomBytes}=require('node:crypto');
const {project}=require('../lotkeys-directory.js');
const token=()=>randomBytes(24).toString('hex');
const lifetime=30*60*1000, limit=64*1024*1024;
function start(){
  const owner=token(), pages=new Map();
  const files=new Map([
    ['/','studio.html'],['/directory.html','directory.html'],['/studio.js','studio.js'],
    ['/visitor.js','visitor.js'],['/lotkeys-directory.js','../lotkeys-directory.js'],
    ['/lotkeys-directory.css','../lotkeys-directory.css']
  ]);
  const purge=()=>{for(const [id,p] of pages)if(p.until<=Date.now())pages.delete(id)};
  const timer=setInterval(purge,30000);timer.unref();
  let pending=false;
  const server=http.createServer(async(req,res)=>{
    const path=req.url,method=req.method;
    const host='127.0.0.1:'+server.address().port;
    const json=(status,data={})=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))};
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; frame-src https://www.google.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    if(req.headers.host!==host || (method!=='GET' && req.headers.origin!=='http://'+host))return json(403);
    if(method==='GET' && files.has(path)){
      const file=files.get(path);
      res.setHeader('Content-Type',file.endsWith('js')?'text/javascript':file.endsWith('css')?'text/css':'text/html; charset=utf-8');
      return res.end(readFileSync(join(__dirname,file)));
    }
    const isOwner=req.headers.authorization==='Bearer '+owner;
    const length=Number(req.headers['content-length']);
    async function bytes(max){
      if(!Number.isInteger(length)||length<1||length>max)throw Error();
      const parts=[];let received=0;
      for await(const part of req){received+=part.length;if(received>max)throw Error();parts.push(part)}
      if(received!==length)throw Error();
      return Buffer.concat(parts);
    }
    purge();
    try{
      if(path==='/pages' && method==='POST'){
        if(!isOwner)return json(403);
        if(pages.size>=10)return json(429);
        const {vehicle,rep,store,video}=JSON.parse(await bytes(12000));
        const info=project(vehicle,rep,store);
        const id=token();
        pages.set(id,{info,until:Date.now()+lifetime,ready:!video,events:{}});
        return json(201,{id});
      }
      const match=path.match(/^\/(page|media|event|activity)\/([a-f0-9]{48})$/);
      if(!match)return json(404);
      const [,route,id]=match,p=pages.get(id);
      if(!p)return json(404);
      if(route==='page' && method==='DELETE' && isOwner){pages.delete(id);return json(200)}
      if(route==='media' && method==='PUT' && isOwner && !p.ready){
        const type=req.headers['content-type'];
        if(!['video/mp4','video/webm'].includes(type))return json(415);
        if(pending || [...pages.values()].reduce((n,x)=>n+(x.video?.length||0),0)+length>limit)return json(413);
        pending=true;
        try{
          const video=await bytes(limit);
          if(!pages.has(id) || p.until<=Date.now())return json(410);
          Object.assign(p,{video,type,ready:true});
          return json(201);
        }finally{pending=false}
      }
      if(!p.ready)return json(404);
      if(route==='page' && method==='GET')return json(200,{info:p.info,video:!!p.video});
      if(route==='media' && method==='GET' && p.video){
        const n=p.video.length,range=req.headers.range,parsed=range?.match(/^bytes=(\d+)-(\d*)$/);
        const first=parsed?Number(parsed[1]):0,last=parsed?.[2]?Math.min(n-1,Number(parsed[2])):n-1;
        if(range && (!parsed || first>last)){res.setHeader('Content-Range','bytes */'+n);return json(416)}
        if(range)res.setHeader('Content-Range','bytes '+first+'-'+last+'/'+n);
        res.writeHead(range?206:200,{'Accept-Ranges':'bytes','Content-Length':last-first+1,'Content-Type':p.type});
        return res.end(p.video.subarray(first,last+1));
      }
      if(route==='event' && method==='POST'){
        const {event,device}=JSON.parse(await bytes(200));
        if(!(event==='opened'||(event==='playing' && p.video)) ||
           !['small screen','medium screen','large screen'].includes(device))return json(400);
        p.events[event] ??= {device,at:Date.now()};
        return json(200);
      }
      if(route==='activity' && method==='GET' && isOwner)return json(200,p.events);
      return json(404);
    }catch{return json(400)}
  });
  server.on('close',()=>{clearInterval(timer);pages.clear()});
  return new Promise((resolve,reject)=>{
    server.on('error',reject);
    server.listen(0,'127.0.0.1',()=>resolve({server,owner,url:'http://127.0.0.1:'+server.address().port}));
  });
}
module.exports={start};
if(require.main===module)start().then(({owner,url})=>console.log('Private local studio (do not share) '+url+'/#'+owner));
