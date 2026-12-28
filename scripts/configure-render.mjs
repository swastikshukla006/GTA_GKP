import {readFile,writeFile} from 'node:fs/promises';
const raw=process.argv[2];let url;
try{url=new URL(raw)}catch{throw Error('Provide the actual HTTPS Render service URL')}
if(url.protocol!=='https:'||!url.hostname.endsWith('.onrender.com')||url.pathname!=='/'||url.username||url.password||url.search||url.hash)throw Error('Expected an HTTPS .onrender.com origin');
const config=JSON.parse(await readFile('vercel.json','utf8'));config.rewrites=[{source:'/api/:path*',destination:url.origin+'/api/:path*'}];await writeFile('vercel.json',JSON.stringify(config,null,2)+'\n');console.log('Render proxy configured; commit and redeploy Vercel.');
