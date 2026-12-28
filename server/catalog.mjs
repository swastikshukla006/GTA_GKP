export const products=[
 {id:'veg',market:'basket',name:'Vegetable pack',price:90,pickup:'moh'},
 {id:'milk',market:'basket',name:'Milk and bread',price:65,pickup:'golghar'},
 {id:'fruit',market:'basket',name:'Fresh fruit box',price:120,pickup:'asuran'},
 {id:'water',market:'basket',name:'Water and snacks',price:70,pickup:'moh'},
 {id:'thali',market:'food',name:'Veg thali',price:160,pickup:'golghar'},
 {id:'dosa',market:'food',name:'Masala dosa',price:100,pickup:'civil'},
 {id:'noodles',market:'food',name:'Veg noodles',price:130,pickup:'asuran'},
 {id:'biryani',market:'food',name:'Veg biryani',price:180,pickup:'betiyahata'},
 {id:'pizza',market:'food',name:'Paneer pizza',price:220,pickup:'golghar'},
 {id:'tea',market:'food',name:'Chai and samosa',price:50,pickup:'station'}
];
export const fee=35, reward=90;
export const places=new Set(['moh','golghar','civil','asuran','betiyahata','station','kauwa','aiims','brd','nauka','tara','khorabar','cantt','gorakhnath']);
export function orderInput(b){const item=products.find(p=>p.id===b.productId);if(!item||!places.has(b.destination)||item.pickup===b.destination)return null;return {productId:item.id,item:item.name,market:item.market,pickup:item.pickup,destination:b.destination,price:item.price+fee,reward,quantity:1}}
