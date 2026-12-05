import {NextResponse} from 'next/server';
import {createItem,notionEnabled,queryItems,updateItem} from '@/lib/notion';
import {demoItems} from '@/lib/demo';

export async function GET(){
  try{
    if(!notionEnabled()) return NextResponse.json({live:false,items:demoItems});
    return NextResponse.json({live:true,items:await queryItems()});
  }catch(e:any){
    return NextResponse.json({live:false,items:demoItems,error:e.message},{status:200});
  }
}

export async function POST(req:Request){
  try{
    const input=await req.json();
    if(!input.name) return NextResponse.json({error:'Name is required'},{status:400});
    const result=await createItem(input);
    return NextResponse.json({ok:true,result});
  }catch(e:any){return NextResponse.json({error:e.message},{status:500})}
}

export async function PATCH(req:Request){
  try{
    const {id,changes}=await req.json();
    if(!id) return NextResponse.json({error:'id required'},{status:400});
    const result=await updateItem(id,changes||{});
    return NextResponse.json({ok:true,result});
  }catch(e:any){return NextResponse.json({error:e.message},{status:500})}
}

export async function DELETE(req:Request){
  try{
    const {id}=await req.json();
    if(!id) return NextResponse.json({error:'id required'},{status:400});
    const {deleteItem}=await import('@/lib/notion');
    const result=await deleteItem(id);
    return NextResponse.json({ok:true,result});
  }catch(e:any){return NextResponse.json({error:e.message},{status:500})}
}

