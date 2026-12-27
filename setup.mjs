import { openDB,createStore } from './db.mjs';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
const [slug,name,currency,email]=process.argv.slice(2);
if(!slug||!name||!currency||!email){console.error('Usage: npm run setup -- <slug> "<store name>" <HKD|USD|SGD|TWD|GBP|EUR|JPY> <owner email>');process.exit(1);}
let password;
if(process.stdin.isTTY){
 process.stdout.write('Create a NEW owner password (12+ characters): ');
 const muted=new Writable({write(_chunk,_enc,callback){callback();}});
 const rl=createInterface({input:process.stdin,output:muted,terminal:true});
 try{password=await rl.question('');}finally{rl.close();process.stdout.write('\n');}
}else{
 const chunks=[];for await(const chunk of process.stdin)chunks.push(chunk);
 password=Buffer.concat(chunks).toString('utf8').replace(/\r?\n$/,'');
}
const db=openDB(process.env.COMMERCE_DB);
try{createStore(db,{slug,name,currency,email,password});console.log('Store created. Run npm start then sign in.');}
catch(error){console.error('Setup failed: '+error.message);process.exitCode=1;}
finally{db.close();}
