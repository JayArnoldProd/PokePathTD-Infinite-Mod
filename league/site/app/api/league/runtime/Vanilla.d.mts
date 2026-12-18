export const gear:Record<string,{id:string,price:number,isEquipable:boolean,megaStone?:boolean,tier:string,amount?:number}>;
export const inventory:string[],families:string[],pools:number[][],rewards:number[],eggs:number[];
export function species(index:number,level:number,id?:string|null,alt?:boolean,inverted?:boolean,copy?:string|null):{
 name:string,base:string,tiles:number[],range:number,cost:string,switchable:boolean,held:string|null,ability:string,mega:boolean
};
export function canHold(index:number,level:number,id:string,alt?:boolean,inverted?:boolean):boolean;
export function simulate(options:{
 map:number,wave:number,health:number,stars:number,units:(string|number|boolean|null|undefined)[][],seed:number,trace:boolean,bag:string[],live?:{orders:unknown[],members:unknown[],gold:number,cap:number,slots:number,owned:string[],badges:number[],challenge:unknown}
}):{win:boolean,health:number,ticks:number,gold:number,kills:number,frames:unknown[],ids:string[],badges:number[],rewards:string[],spent:number,levels:Record<string,number>,layout:number[][]};
export const codes:Record<string,{id:string,reward:{kind:string,key?:string,id?:number,amount?:number}}>,words:Record<string,string>;
export const shops:string[][],challenges:Record<number,string[]>,bosses:Record<number,string>;
