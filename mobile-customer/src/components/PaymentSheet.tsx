import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, View, Text, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { Button } from './Ui';
import { API_URL } from '@/lib/api';
import { paymentMatches } from '@/lib/checkout';
const escape=(value:unknown)=>String(value??'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
export type PaymentSession={type:'razorpay'|'payu';data:any;name:string;email:string;phone:string};
export function PaymentSheet({session,onComplete,onCancel}:{session:PaymentSession|null;onComplete:(result:any)=>void;onCancel:()=>void}) {
 const callbacks=useRef({onComplete,onCancel});callbacks.current={onComplete,onCancel};const [error,setError]=useState('');const [retry,setRetry]=useState(0);const handled=useRef(false);
 useEffect(()=>{handled.current=false;setError('')},[session]);
 const receive=(r:any)=>{if(handled.current||!session)return;if(r.cancelled){handled.current=true;callbacks.current.onCancel();return;}if(!r.ok){handled.current=true;callbacks.current.onComplete(r);return;}if(!paymentMatches(session,r)){setError('Payment response did not match this checkout. Resume your payment to confirm it.');return;}handled.current=true;callbacks.current.onComplete(r)};
 useEffect(()=>{
  if(!session||Platform.OS!=='web')return;
  let active=true;let popup:Window|null=null;let checkout:any;
  const {data}=session;
  const receiveWeb=(event:MessageEvent)=>{if(event.origin!==new URL(API_URL).origin||event.source!==popup)return;const r=event.data;if(r?.source==='hrbasket-payu')receive(r)};
  const start=async()=>{try{
   if(session.type==='razorpay'){
    if(!(window as any).Razorpay)await new Promise<void>((resolve,reject)=>{const script=document.createElement('script');script.src='https://checkout.razorpay.com/v1/checkout.js';script.onload=()=>resolve();script.onerror=()=>reject(new Error('Unable to load the payment provider.'));document.head.appendChild(script)});
    if(!active)return;
    checkout=new (window as any).Razorpay({key:data.keyId,amount:data.amount,currency:data.currency,order_id:data.orderId,name:data.merchantName,prefill:{name:session.name,email:session.email,contact:session.phone},handler:(r:any)=>receive({ok:true,razorpayOrderId:r.razorpay_order_id,razorpayPaymentId:r.razorpay_payment_id,razorpaySignature:r.razorpay_signature}),modal:{ondismiss:()=>{if(active)receive({cancelled:true})}}});checkout.on('payment.failed',(r:any)=>receive({ok:false,error:r.error.description}));checkout.open();
   }else{
    const url=new URL(data.action);if(url.protocol!=='https:')throw new Error('Invalid payment provider URL.');
    popup=window.open('about:blank','customer-payu-checkout','width=520,height=760');if(!popup)throw new Error('Allow the payment popup, then tap Retry payment.');
    window.addEventListener('message',receiveWeb);const form=document.createElement('form');form.method='POST';form.action=url.href;form.target='customer-payu-checkout';for(const [key,value] of Object.entries(data.fields||{})){const input=document.createElement('input');input.type='hidden';input.name=key;input.value=String(value);form.appendChild(input)}document.body.appendChild(form);form.submit();form.remove();
   }
  }catch(e:any){if(active)setError(e.message)}};
  void start();return()=>{active=false;window.removeEventListener('message',receiveWeb);checkout?.close();popup?.close()};
 },[session,retry]);
 if(!session)return null;
 const {data}=session;const scriptJSON=(value:unknown)=>JSON.stringify(value).replace(/</g,'\\u003c');
 const html=session.type==='razorpay'?`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><script src="https://checkout.razorpay.com/v1/checkout.js"></script></head><body><p>Opening secure payment…</p><script>
 const send=(data)=>window.ReactNativeWebView.postMessage(JSON.stringify(data));
 const options=${scriptJSON({key:data.keyId,amount:data.amount,currency:data.currency,order_id:data.orderId,name:data.merchantName,prefill:{name:session.name,email:session.email,contact:session.phone}})};
 options.handler=(r)=>send({ok:true,razorpayOrderId:r.razorpay_order_id,razorpayPaymentId:r.razorpay_payment_id,razorpaySignature:r.razorpay_signature});options.modal={ondismiss:()=>send({cancelled:true})};
 const checkout=new Razorpay(options);checkout.on('payment.failed',r=>send({ok:false,error:r.error.description}));checkout.open();</script></body></html>`:`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><form id="pay" method="POST" action="${escape(data.action)}">${Object.entries(data.fields||{}).map(([k,v])=>`<input type="hidden" name="${escape(k)}" value="${escape(v)}">`).join('')}</form><script>document.getElementById('pay').submit()</script></body></html>`;
 return <Modal visible animationType="slide" onRequestClose={onCancel}><View style={s.wrap}><View style={s.header}><Text style={s.title}>Secure payment</Text><Button title="Close" variant="outline" onPress={onCancel}/></View>{!!error&&<View style={{padding:16,gap:12}}><Text accessibilityRole="alert" style={{color:'#b42318'}}>{error}</Text>{Platform.OS==='web'&&<Button title="Retry payment" onPress={()=>setRetry(v=>v+1)}/>}</View>}{Platform.OS==='web'?<Text style={{padding:16}}>Complete your payment in the secure checkout window.</Text>:<WebView source={{html,baseUrl:API_URL.replace(/\/api$/,'')}} originWhitelist={['https://*','http://*','about:*']} javaScriptEnabled domStorageEnabled injectedJavaScript={`if(window.p && window.p.source==='hrbasket-payu')window.ReactNativeWebView.postMessage(JSON.stringify(window.p));true;`} onMessage={event=>{try{const r=JSON.parse(event.nativeEvent.data);if(session.type==='payu'&&(r.source!=='hrbasket-payu'||r.txnid!==data.fields.txnid))return;receive(r)}catch{setError('Unable to read the payment response. Close checkout and resume to verify it.')}}} onError={()=>setError('Unable to load payment provider. Close checkout and resume your pending payment.')}/>}</View></Modal>;
}
const s=StyleSheet.create({wrap:{flex:1,paddingTop:50,backgroundColor:'white'},header:{padding:14,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},title:{fontSize:20,fontWeight:'800'}});
