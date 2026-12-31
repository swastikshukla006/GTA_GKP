/* A* over actual connected road segments, supporting one-way access. */
(function(root){
'use strict';
class Heap{
 constructor(){this.a=[]}
 push(x){let i=this.a.length;this.a.push(x);while(i){const p=(i-1)>>1;if(this.a[p].priority<=x.priority)break;this.a[i]=this.a[p];i=p}this.a[i]=x}
 pop(){const x=this.a[0],last=this.a.pop();if(this.a.length){let i=0;while(i*2+1<this.a.length){let j=i*2+1;if(j+1<this.a.length&&this.a[j+1].priority<this.a[j].priority)j++;if(this.a[j].priority>=last.priority)break;this.a[i]=this.a[j];i=j}this.a[i]=last}return x}
 get length(){return this.a.length}
}
function direction(edge,n){return edge.a.key===n.key?1:-1}
const vehicleForbidden=new Set(['footway','path','pedestrian','steps','cycleway','bridleway','corridor','construction','proposed']);
function allowed(edge,walk=false){return walk?!['motorway','motorway_link','trunk','trunk_link','construction','proposed'].includes(edge.highway):!vehicleForbidden.has(edge.highway)&&edge.access!=='no'&&edge.motor_vehicle!=='no'}
function canLeave(edge,n,walk=false){return allowed(edge,walk)&&(walk||!edge.oneway||edge.oneway===direction(edge,n))}
function canArrive(edge,n,walk=false){return allowed(edge,walk)&&(walk||!edge.oneway||edge.oneway===-direction(edge,n))}
function links(path){return path.slice(1).map((n,i)=>{const a=path[i],r=a.edges.find(e=>canLeave(e,a)&&((e.a===a&&e.b===n)||(e.b===a&&e.a===n)));return r?{r,dir:direction(r,a)}:null}).filter(Boolean)}
function find(a,b,nodes,walk=false){if(!a||!b)return[];const h=n=>Math.hypot(n.x-b.x,n.z-b.z)*.9,dist=new Map([[a.key,0]]),prev=new Map(),heap=new Heap();heap.push({n:a,d:0,priority:h(a)});
 while(heap.length){const {n,d}=heap.pop();if(dist.get(n.key)!==d)continue;if(n.key===b.key){const path=[];for(let key=b.key;key!==undefined;key=prev.get(key)){path.push(nodes.get(key));if(key===a.key)break}return path.reverse()}
  for(const edge of n.edges){if(!canLeave(edge,n,walk))continue;const next=edge.a.key===n.key?edge.b:edge.a,nd=d+edge.len*(edge.major?.92:1);if(nd<(dist.get(next.key)??Infinity)){dist.set(next.key,nd);prev.set(next.key,n.key);heap.push({n:next,d:nd,priority:nd+h(next)})}}
 }return[]}
root.GKPRouting={find,canLeave,canArrive,allowed,direction,links};
})(typeof window==='undefined'?globalThis:window);
