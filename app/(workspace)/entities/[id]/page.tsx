import {EntityDetail} from "@/components/entity-detail";
export default async function EntityDetailRoute({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 return <EntityDetail entityId={id}/>;
}