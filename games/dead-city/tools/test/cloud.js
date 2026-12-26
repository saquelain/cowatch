// pictures of a smoke cloud: thrown with the key, from outside, from inside, in a room; and does the enemy's name show through it
module.exports=async(p,shot)=>{await p.evaluate(()=>{Object.assign(GAME.P,{size:'3v3',who:'spectre',gun:'ar',told:9,smoked:1});GAME.play()});await p.waitForFunction('GAME.mode==="play"&&GAME.crew.length>5',null,{timeout:60000});
const run=(n,dt=1/30)=>p.evaluate(([n,dt])=>{GAME.test.skip=true;for(let i=0;i<n;i++)GAME.matchFrame(dt);GAME.test.skip=false;GAME.matchFrame(.004);GAME.test.skip=true;return GAME.M.clouds.length},[n,dt]);
await p.evaluate(()=>{const G=GAME;G.test.hold=G.test.skip=true;for(let i=0;i<200&&G.M.phase!=='live';i++)G.matchFrame(1/20);G.M.people.forEach((q,i)=>{if(q!==G.me){q.think=q.bot;q.bot.ready=true;if(i>3){q.alive=false;q.back=9999}}})});
const at=(x,z,yaw,pitch=0,y=0)=>p.evaluate(a=>{const m=GAME.me;Object.assign(m,{x:a[0],y:a[4],z:a[1],vx:0,vz:0,hp:100,safe:99});m.input.yaw=m.yaw=a[2];m.input.pitch=m.pitch=a[3]},[x,z,yaw,pitch,y]);
for(const q of [1,2,3])await p.evaluate(q=>{const o=GAME.M.people[q];o.alive=false;o.back=9999;o.x=60},q);
await at(-14,0,-Math.PI/2,0);await p.keyboard.press('KeyE');await run(18);await shot('smoke-hand');console.log('left',await p.evaluate(()=>JSON.stringify(GAME.me.nades)));await run(52);await shot('smoke-early');await run(60);await shot('smoke-full');
console.log('cloud',await p.evaluate(()=>{const c=GAME.M.clouds[0];return c&&[c.x.toFixed(1),c.y.toFixed(2),c.z.toFixed(1),c.t.toFixed(1),c.balls.length].join(' ')}));
const c=await p.evaluate(()=>{const c=GAME.M.clouds[0];return[c.x,c.z]});await at(c[0]-3.4,c[1],-Math.PI/2);await run(2);await shot('smoke-edge');await at(c[0],c[1]+.6,-Math.PI/2,.1);await run(2);await shot('smoke-inside');await at(c[0]+9,c[1]+4,Math.PI/2+.3,.05);await run(4);await shot('smoke-back');
await run(60*3.6|0,1/15);await run(30);await shot('smoke-gone');}
