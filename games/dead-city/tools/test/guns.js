// first person: every gun, idle / aim / fire / reload ; env GUN WHO
module.exports=async(p,shot)=>{const g=process.env.GUN||'ar',who=process.env.WHO||'ghost';await p.evaluate(([g,w])=>{GAME.P.gun=g;GAME.P.who=w;GAME.P.told=9;GAME.P.size='3v3'},[g,who]);await p.evaluate(()=>{document.querySelector('#b-go').click()});await p.waitForFunction('GAME.mode==="play"',null,{timeout:30000});
await p.evaluate(()=>{GAME.test.hold=true;window.go=(n,dt,f)=>{for(let i=0;i<n;i++){f&&f(i);GAME.test.skip=i<n-1;GAME.matchFrame(dt||.033)}};GAME.M.wait=0;GAME.M.people.forEach(q=>{if(!q.human){q.auto_=0}});
 const M=GAME.M;M.level={...M.level,react:99,hurt:0};M.people.forEach((q,i)=>{if(i&&q.team)q.level={...q.level,react:99}});
 const put=(q,x,z,y)=>Object.assign(q,{x,y:0,z,vx:0,vz:0,yaw:y}),me=GAME.me;put(me,-10,-1.2,-1.45);me.input.yaw=-1.45;me.input.pitch=-.03;window.stay=()=>{M.people.forEach((q,i)=>{if(i){const o=[[0,0],[-6,1.6],[-8,-3.4],[-3.5,-1.6],[-1,2.6],[1,-3.4]][i];q.x=o[0];q.z=o[1];q.vx=q.vz=0}})}});
const n=g+'_';await p.evaluate(()=>{go(12,.05,()=>stay())});await shot(n+'0');
await p.evaluate(()=>{go(8,.05,()=>{stay();GAME.keys.aim=true})});await shot(n+'1');
await p.evaluate(()=>{stay();GAME.keys.fire=true;go(1,.016,()=>stay());GAME.keys.fire=false});await shot(n+'2');
await p.evaluate(()=>{GAME.keys.aim=false;go(10,.05,()=>stay());GAME.keys.fire=true;go(1,.016,()=>stay());GAME.keys.fire=false});await shot(n+'3');
await p.evaluate(()=>{go(26,.05,()=>stay());GAME.keys.KeyR=true;go(14,.05,()=>stay())});await shot(n+'4');
await p.evaluate(()=>{go(60,.05,()=>stay());GAME.keys.KeyW=true;GAME.keys.ShiftLeft=true;go(7,.05,()=>stay())});await shot(n+'5')}
