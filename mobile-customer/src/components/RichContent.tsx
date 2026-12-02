import { useState } from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import { WebView } from 'react-native-webview';
import RenderHtml from '@native-html/render';
import { openStoreLink } from '@/lib/navigation';
import { STOREFRONT_URL } from '@/lib/api';
const escapeHtml=(text:string)=>text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
function descriptionHtml(text:string){
 const value=String(text||'');
 if(/<\/?[a-z][^>]*>/i.test(value))return value;
 const output:string[]=[];let bullets:string[]=[];
 const flushBullets=()=>{if(bullets.length){output.push(`<ul class="descriptionBullets">${bullets.join('')}</ul>`);bullets=[];}};
 for(const source of value.replace(/\r\n/g,'\n').split('\n')){
  const line=source.trim();const bullet=line.match(/^[-*•]\s+(.+)/);
  if(bullet){bullets.push(`<li>${escapeHtml(bullet[1])}</li>`);continue;}
  flushBullets();
  if(!line){output.push('<div class="descriptionSpacer">&nbsp;</div>');continue;}
  const heading=line.match(/^#{1,3}\s+(.+)$/)||(/:$/.test(line)&&line.length<80? [line,line.slice(0,-1)]:null);
  output.push(heading?`<h3>${escapeHtml(heading[1])}</h3>`:`<p>${escapeHtml(line)}</p>`);
 }
 flushBullets();return output.join('');
}
export function RichContent({html}:{html:string}) {
 const [height,setHeight]=useState(200);
 const {width}=useWindowDimensions();
 const safe=descriptionHtml(html).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'').replace(/javascript:/gi,'');
 if(Platform.OS==='web')return <RenderHtml contentWidth={Math.max(1,width-32)} source={{html:safe}} baseStyle={{color:'#23352b',fontSize:15,lineHeight:24}} />;
 return <View style={{height}}><WebView originWhitelist={['*']} scrollEnabled={false} source={{html:`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font-family:system-ui;color:#23352b;margin:0;line-height:1.6;overflow-wrap:anywhere}p{margin:0 0 12px}h3{font-size:18px;line-height:1.35;margin:20px 0 10px;color:#17211d}ul{margin:0 0 12px;padding:0;list-style:none}li{position:relative;padding-left:23px;margin:0 0 10px}li:before{content:'✓';position:absolute;left:0;color:#176b43;font-weight:800}.descriptionSpacer{height:8px}img,video,iframe{max-width:100%;height:auto}table{max-width:100%;border-collapse:collapse}a{color:#176b43}</style></head><body>${safe}<script>new ResizeObserver(()=>window.ReactNativeWebView.postMessage(String(document.body.scrollHeight))).observe(document.body);</script></body></html>`,baseUrl:STOREFRONT_URL}} onMessage={e=>setHeight(Math.max(100,Math.min(50000,Number(e.nativeEvent.data)||200)))} onShouldStartLoadWithRequest={r=>{if(r.url==='about:blank'||r.url===STOREFRONT_URL||r.navigationType!=='click')return true;openStoreLink(r.url);return false}}/></View>;
}
