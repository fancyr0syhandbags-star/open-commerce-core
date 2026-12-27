import { test,before,after } from 'node:test';
import assert from 'node:assert/strict';
import { openDB, createStore } from '../db.mjs';
import { makeServer } from '../server.mjs';
const db=openDB(':memory:');
let server,base,cookieA,cookieB,ids={};
const pw='Fixture-short-2026!';
const makeReq=async(path,body,cookie='',extra={})=>{
 const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(cookie?{Cookie:cookie}:{}),...extra},body:body===undefined?undefined:JSON.stringify(body)});
 const data=await r.json();
 return {status:r.status,data,cookie:r.headers.get('set-cookie'),headers:r.headers};
};
const reqA=(path,body,extra)=>makeReq(path,body,cookieA,extra),reqB=(path,body)=>makeReq(path,body,cookieB);
const prod=(sku,name,stock,price=12000,preorder=false,active=true)=>({sku,name,stock,price,preorder,active,description:'Fixture',category:'Fixture'});
before(async()=>{
 createStore(db,{slug:'alpha',name:'Alpha Example',currency:'HKD',email:'alpha@example.invalid',password:pw});
 createStore(db,{slug:'beta',name:'Beta Example',currency:'USD',email:'beta@example.invalid',password:pw});
 server=makeServer(db);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base='http://127.0.0.1:'+server.address().port+'/api/';
});
after(async()=>{await new Promise(resolve=>server.close(resolve));db.close()});
test('no authentication, wrong password, session cookie, separate tenant login',async()=>{
 assert.equal((await makeReq('state')).status,401);
 assert.equal((await makeReq('products',prod('S','sample',2))).status,401);
 assert.equal((await makeReq('login',{slug:'alpha',email:'alpha@example.invalid',password:'wrong'})).status,401);
 assert.equal((await makeReq('login',{slug:'beta',email:'alpha@example.invalid',password:pw})).status,401);
 const a=await makeReq('login',{slug:'alpha',email:'alpha@example.invalid',password:pw});
 assert.equal(a.status,200);assert.match(a.cookie,/HttpOnly; SameSite=Strict/);cookieA=a.cookie.split(';')[0];
 const b=await makeReq('login',{slug:'beta',email:'beta@example.invalid',password:pw});assert.equal(b.status,200);cookieB=b.cookie.split(';')[0];
 assert.equal((await reqA('state')).data.store.slug,'alpha');assert.equal((await reqB('state')).data.store.slug,'beta');
 assert.equal(db.prepare('SELECT password_hash FROM users WHERE email=?').get('alpha@example.invalid').password_hash===pw,false);
});
test('CSRF cross-site requests blocked; data not returned across stores',async()=>{
 assert.equal((await reqA('products',prod('A','sample',2),{Origin:'https://evil.example'})).status,403);
 const a=await reqA('products',prod('SKU-01','Alpha sample',3));assert.equal(a.status,200,a.data.error);ids.p=a.data.id;
 const b=await reqB('products',prod('SKU-01','Beta sample',2));assert.equal(b.status,200);ids.pb=b.data.id;
 const c=await reqA('customers',{name:'Alpha customer',email:'customer@example.invalid'});assert.equal(c.status,200);ids.c=c.data.id;
 const d=await reqB('customers',{name:'Beta customer',email:'customer@example.invalid'});assert.equal(d.status,200);ids.cb=d.data.id;
 const bState=(await reqB('state')).data;assert.deepEqual(bState.products.map(x=>x.id),[ids.pb]);assert.deepEqual(bState.customers.map(x=>x.id),[ids.cb]);
 assert.equal((await reqB('products',{...prod('SKU-02','bad',1),id:ids.p})).status,400);
 assert.equal((await reqB('customers',{id:ids.c,name:'Bad',email:'malicious@example.invalid'})).status,400);
 assert.equal((await reqB('orders',{customer_id:ids.c,items:[{product_id:ids.pb,qty:1}]})).status,400);
 assert.equal((await reqB('orders',{customer_id:ids.cb,items:[{product_id:ids.p,qty:1}]})).status,400);
 assert.equal((await reqA('state')).data.products[0].name,'Alpha sample');
});
test('input errors, inactive product and insufficient inventory do not create order',async()=>{
 for(const price of [-1,1.1,'100'])assert.equal((await reqA('products',prod('invalid','Bad',1,price))).status,400);
 assert.equal((await reqA('products',prod('SKU-01','Duplicate',1))).status,400);
 assert.equal((await reqA('customers',{name:'Bad',email:'bad'})).status,400);
 const inactive=await reqA('products',prod('Inactive','Inactive',10,100,false,false));
 assert.equal((await reqA('orders',{customer_id:ids.c,items:[{product_id:inactive.data.id,qty:1}]})).status,400);
 for(const qty of [0,-1,1.5,4])assert.equal((await reqA('orders',{customer_id:ids.c,items:[{product_id:ids.p,qty}]})).status,400);
 assert.equal((await reqA('state')).data.orders.length,0);assert.equal(db.prepare('SELECT stock FROM products WHERE id=?').get(ids.p).stock,3);
});
test('valid order snapshots price & label, atomically aggregates duplicate lines; cancellation returns stock once',async()=>{
 const order=await reqA('orders',{customer_id:ids.c,items:[{product_id:ids.p,qty:1},{product_id:ids.p,qty:2}]});assert.equal(order.status,200,order.data.error);ids.o=order.data.id;
 let a=(await reqA('state')).data,o=a.orders[0];assert.equal(o.total,36000);assert.equal(o.items[0].qty,3);assert.equal(o.items[0].reserved,3);assert.equal(a.products.find(p=>p.id===ids.p).stock,0);
 assert.equal((await reqA('products',{id:ids.p,...prod('SKU-01','Renamed',0,14000)})).status,200);
 a=(await reqA('state')).data;o=a.orders.find(o=>o.id===ids.o);assert.equal(o.items[0].name,'Alpha sample');assert.equal(o.items[0].price,12000);assert.equal(o.total,36000);
 assert.equal((await reqB('order-status',{id:ids.o,status:'cancelled',payment:'pending',shipment:'unfulfilled'})).status,400);
 for(let i=0;i<2;i++)assert.equal((await reqA('order-status',{id:ids.o,status:'cancelled',payment:'pending',shipment:'unfulfilled'})).status,200);
 assert.equal(db.prepare('SELECT stock FROM products WHERE id=?').get(ids.p).stock,3);
 assert.equal((await reqA('order-status',{id:ids.o,status:'processing',payment:'pending',shipment:'unfulfilled'})).status,400);
});
test('preorder can exceed stock, only actual reserved units restored',async()=>{
 const p=await reqA('products',prod('PRE','Preorder',2,3000,true));assert.equal(p.status,200);ids.pre=p.data.id;
 const r=await reqA('orders',{customer_id:ids.c,items:[{product_id:ids.pre,qty:5}]});assert.equal(r.status,200,r.data.error);ids.preo=r.data.id;
 const a=(await reqA('state')).data,o=a.orders.find(o=>o.id===ids.preo);assert.equal(o.items[0].reserved,2);assert.equal(o.items[0].qty,5);assert.equal(o.total,15000);
 assert.equal(db.prepare('SELECT stock FROM products WHERE id=?').get(ids.pre).stock,0);
 assert.equal((await reqA('order-status',{id:ids.preo,status:'cancelled',payment:'pending',shipment:'unfulfilled'})).status,200);assert.equal(db.prepare('SELECT stock FROM products WHERE id=?').get(ids.pre).stock,2);
});
test('order, payment & shipment update independently; shipped cannot restore inventory; refund must follow recorded payment',async()=>{
 const r=await reqA('orders',{customer_id:ids.c,items:[{product_id:ids.p,qty:1}]});assert.equal(r.status,200);let id=r.data.id;
 assert.equal((await reqA('order-status',{id,status:'processing',payment:'refunded',shipment:'unfulfilled'})).status,400);
 assert.equal((await reqA('order-status',{id,status:'processing',payment:'paid',shipment:'unfulfilled'})).status,200);
 let o=(await reqA('state')).data.orders.find(o=>o.id===id);assert.equal(o.status,'processing');assert.equal(o.payment,'paid');assert.equal(o.shipment,'unfulfilled');
 assert.equal((await reqA('order-status',{id,status:'processing',payment:'paid',shipment:'shipped'})).status,200);
 assert.equal((await reqA('order-status',{id,status:'cancelled',payment:'paid',shipment:'unfulfilled'})).status,400);
 assert.equal((await reqA('order-status',{id,status:'processing',payment:'paid',shipment:'unfulfilled'})).status,400);
 assert.equal((await reqA('order-status',{id,status:'completed',payment:'paid',shipment:'delivered'})).status,200);
 assert.equal((await reqA('order-status',{id,status:'completed',payment:'refunded',shipment:'delivered'})).status,200);
 assert.equal((await reqA('order-status',{id,status:'completed',payment:'paid',shipment:'delivered'})).status,400);
 assert.equal(db.prepare('SELECT stock FROM products WHERE id=?').get(ids.p).stock,2);
});
test('settings and audit tenant-scoped, logout invalidates token',async()=>{
 assert.equal((await reqA('settings',{name:'Alpha updated'})).status,200);
 const a=(await reqA('state')).data,b=(await reqB('state')).data;
 assert.equal(a.store.name,'Alpha updated');assert.equal(b.store.name,'Beta Example');assert.ok(a.logs.some(x=>x.action==='更新店鋪設定'));assert.ok(!b.logs.some(x=>x.detail==='Alpha updated'));
 assert.equal((await reqB('logout',{})).status,200);assert.equal((await reqB('state')).status,401);assert.equal((await reqA('state')).status,200);
});
test('real UI static routes and headers',async()=>{
 const root=base.slice(0,-4);const r=await fetch(root);assert.equal(r.status,200);assert.match(await r.text(),/Open Commerce/);assert.match(r.headers.get('content-security-policy'),/script-src 'self'/);
 for(const file of ['app.js','style.css'])assert.equal((await fetch(root+file)).status,200);
});
