"use client";
import {MapContainer,Marker,Popup,TileLayer} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
export type MapPoint={id:string;name:string;type:string;city:string;country:string;lat:number;lng:number};
const markerIcon=L.divIcon({className:"mm-marker",html:"<span></span>",iconSize:[20,20],iconAnchor:[10,10]});
export default function LeafletMap({points}:{points:MapPoint[]}){
 const center:[number,number]=points.length?[points[0].lat,points[0].lng]:[34.5,62];
 return <MapContainer center={center} zoom={points.length?7:5} scrollWheelZoom={false}>
  <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
  {points.map((p)=><Marker key={p.id} position={[p.lat,p.lng]} icon={markerIcon}><Popup><strong>{p.name}</strong><br/>{p.city?p.city+"، ":""}{p.country}<br/>{p.type==="person"?"شخص":"سازمان"}</Popup></Marker>)}
 </MapContainer>;
}