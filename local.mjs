import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {connect} from './checks/sqlite.mjs'
import {handle} from './app/service.mjs'
import {execFile} from 'node:child_process'
const db=connect('seatsprint3.db')
const url='http://127.0.0.1:8765'
const files={'/index.html':'text/html','/main.js':'application/javascript','/main.css':'text/css','/road.svg':'image/svg+xml','/favicon.svg':'image/svg+xml','/lab.html':'text/html'}
createServer(async(req,res)=>{
 try{
  if(req.headers.host!=='127.0.0.1:8765'){res.writeHead(403).end();return}
  if(req.url==='/api'&&req.method==='POST'){
   if(req.headers.origin&&req.headers.origin!==url){res.writeHead(403).end();return}
   let body=''
   for await(const chunk of req){body+=chunk;if(body.length>4096){res.writeHead(413).end();return}}
   const result=await handle(new Request(url+'/api',{method:'POST',headers:req.headers,body}),db)
   res.writeHead(result.status,Object.fromEntries(result.headers)).end(await result.text())
   return
  }
  const path=req.url==='/'?'/index.html':req.url
  if(!Object.hasOwn(files,path)){res.writeHead(404).end();return}
  res.writeHead(200,{'Content-Type':files[path]+'; charset=utf-8'}).end(readFileSync(new URL('./public'+path,import.meta.url)))
 }catch(e){console.error(e.message);res.writeHead(500).end('Local server error')}
}).listen(8765,'127.0.0.1',()=>{
 console.log('SeatSprint 3.0 running at '+url+'  |  Ctrl+C to stop')
 if(process.platform==='win32')execFile('explorer.exe',[url])
})
