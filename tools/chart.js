const {Engine}=require('../js/engine.js');
const ups=[2,3,4,5,6,7,8,9,10,1];
const hardCards={5:[2,3],6:[2,4],7:[2,5],8:[3,5],9:[4,5],10:[4,6],11:[5,6],12:[10,2],13:[10,3],14:[10,4],15:[10,5],16:[10,6],17:[10,7]};
function code(rules,cards,up){const e=new Engine(rules,[...cards,up]);const[a,b]=cards;
 return e.chartCode({hard:a+b,ace:a==1||b==1,pairRank:a==b?a:null,twoCards:true},up);}
for (const rules of [{h17:false},{h17:true}]) {
 console.log('\n',JSON.stringify(new Engine(rules).rules),'gameEV%',(new Engine(rules).gameEV()*100).toFixed(3));
 console.log('      '+ups.map(u=>(u==1?'A':String(u)).padEnd(3)).join(''));
 const row=(n,c)=>console.log(n.padEnd(6)+ups.map(u=>code(rules,c,u).padEnd(3)).join(''));
 for(let t=5;t<=17;t++) row('H'+t,hardCards[t]);
 for(let x=2;x<=9;x++) row('A,'+x,[1,x]);
 for(let x of [2,3,4,5,6,7,8,9,10,1]) row('P'+x,[x,x]);
}
