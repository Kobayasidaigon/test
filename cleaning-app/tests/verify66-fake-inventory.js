const http=require('http');const hits=[];
http.createServer((q,s)=>{ if(q.url.startsWith('/enter')){hits.push(q.url);s.end('<title>INV</title>ENTERED');} else if(q.url==='/hits'){s.end(JSON.stringify(hits));} else s.end('x');}).listen(4001);
