export async function mapConcurrent<T,R>(items:T[],limit:number,run:(item:T,index:number)=>Promise<R>):Promise<R[]>{
 const result=new Array<R>(items.length);let next=0;
 await Promise.all(Array.from({length:Math.min(Math.max(1,limit),items.length)},async()=>{while(next<items.length){const index=next++;result[index]=await run(items[index],index);}}));return result;
}
