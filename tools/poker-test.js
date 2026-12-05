const P=require('../js/poker-eval.js');
const c=(r,s)=>{const R='23456789TJQKA'.indexOf(r);return R*4+'shdc'.indexOf(s)};
const h=str=>str.split(' ').map(x=>c(x[0],x[1]));
const cases=[['As Ks Qs Js Ts 2d 3c','Royal flush'],['Ah 2d 3c 4s 5h Kd Kc','Straight, Five high'],['Kh Kd Kc 2s 2h 2d 9c','Full house, Kings full of Twos'],['9h 9d 9c 9s Ah 2d 3c','Four Nines'],['Ah Kh 2h 7h 9h 9d 9c','Flush, Ace high'],['Ah Ad Kc Ks Qh Qd 2c','Two pair, Aces and Kings'],['2h 3d 7c 9s Jh Qd Ac','Ace high'],['Th Jd Qc Ks Ah 2d 2c','Straight, Ace high']];
let ok=true;for(const [x,exp] of cases){const d=P.describe(P.evaluate(h(x)));if(d!==exp){ok=false;console.log('FAIL',x,d,exp)}}
// two pair vs two pair kicker
console.log('kicker ok', P.evaluate(h('Ah Ad Kc Ks Qh 2d 3c'))>P.evaluate(h('Ah Ad Kc Ks Jh 2d 3c')));
console.log('evals',ok);
const t=Date.now();
console.log('AA vs1', P.equity(h('Ah As'),[],1,20000).equity.toFixed(3),'(85.2%)');
console.log('72o vs1', P.equity(h('7h 2s'),[],1,20000).equity.toFixed(3),'(34.6%)');
console.log('AKs vs1', P.equity(h('Ah Kh'),[],1,20000).equity.toFixed(3),'(67.0%)');
console.log('AA vs5', P.equity(h('Ah As'),[],5,20000).equity.toFixed(3),'(49.2%)');
console.log('ms',Date.now()-t);
console.log('outs flush draw', JSON.stringify(P.outs(h('Ah Kh'),h('2h 7h Qc'))));
console.log('outs OESD', JSON.stringify(P.outs(h('8c 9d'),h('Ts Jh 2c'))));
