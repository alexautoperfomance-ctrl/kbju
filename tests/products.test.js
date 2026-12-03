// v1.23: сохранённый продукт находится по короткому имени и берёт вес 1 шт
const assert=require('assert');
const KP=require('../parser.js');
const mine={n:'Сырок творожный глазированный Б.Ю. Александров ваниль в молочном шоколаде',k:420,p:8.5,f:28,c:33,pc:50,own:1,s:['сырок александров','сырок ванильный','Б.Ю. Александров']};
const gen={n:'сырок глазированный',k:370,p:8,f:23,c:32,pc:40};
const ix=KP.makeIndex([gen,mine],[]);
const hit=q=>{ const r=KP.parse(q,{index:ix,meal:'перекус'}); assert(r[0]&&r[0].food, 'нет продукта для '+q); return r[0] };
let it=hit('сырок александров');
assert(it.food.own && /Александров/.test(it.food.n), it.food.n);
assert(it.g===50, 'граммы 1 шт: '+it.g);
it=hit('два сырка александров');
assert(it.g===100, 'два сырка: '+it.g);
it=hit('сырок александров 40 г');
assert(it.g===40, 'явные граммы: '+it.g);
const r=KP.search(ix,'скир экспонента',5);
// без этого продукта — просто не падаем
console.log('products.test.js ok', hit('сырок александров').food.n, hit('два сырка александров').g+'г');
