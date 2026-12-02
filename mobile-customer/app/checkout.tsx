import { checkoutAddress, validateCheckoutAddress, paymentMatches } from '@/lib/checkout';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Screen } from '@/components/Screen';
import { OrderSummary } from '@/components/CustomerOrderPanels';
import { Button, Field, Chip } from '@/components/Ui';
import { PaymentSheet, PaymentSession } from '@/components/PaymentSheet';
import { useAuth } from '@/context/AuthContext';
import { useShop } from '@/context/ShopContext';
import { api } from '@/lib/api';
import { money, orderItems } from '@/lib/commerce';
import { colors } from '@/theme';
import type { Address, Order } from '@/types';
export default function Checkout(){
 const {customer,ready}=useAuth();const {cart,subtotal,clearCart,store}=useShop();const [f,setF]=useState({name:'',email:'',phone:'',billingAddress:'',billingCity:'',billingState:'',billingPostalCode:'',shippingAddress:'',city:'',state:'',postalCode:''});
 const [same,setSame]=useState(true);const [methods,setMethods]=useState<any[]>([]);const [methodsLoading,setMethodsLoading]=useState(true);const [methodsError,setMethodsError]=useState('');const [method,setMethod]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [quoteError,setQuoteError]=useState('');const [otp,setOtp]=useState('');const [challenge,setChallenge]=useState('');const [verified,setVerified]=useState(false);const [quote,setQuote]=useState<any>();const [quoting,setQuoting]=useState(false);const [session,setSession]=useState<PaymentSession|null>(null);const [pending,setPending]=useState<any>();const [completed,setCompleted]=useState<Order[]>([]);const [confirmationError,setConfirmationError]=useState('');const submitting=useRef(false);const pendingRef=useRef<any>(null);const [quoteRevision,setQuoteRevision]=useState(0);
 const [pendingLoaded, setPendingLoaded] = useState(false);
 const [confirmReset, setConfirmReset] = useState(false);
 const owner=customer?.id||customer?._id;const pendingKey=`customer_pending_payment_${owner}`;
 useEffect(()=>{if(ready&&!customer)router.replace({pathname:'/login',params:{redirect:'/checkout'}})},[ready,customer]);
 const useAddress=(a:Address)=>setF(x=>({...x,billingAddress:a.line1,billingCity:a.city,billingState:a.state,billingPostalCode:a.postalCode}));
 useEffect(()=>{if(!customer)return;setF(x=>({...x,name:customer.name,email:customer.email,phone:customer.phone||''}));const a=customer.addresses?.find(a=>a.isDefault)||customer.addresses?.[0];if(a)useAddress(a);setMethodsLoading(true);setMethodsError('');api.paymentMethods().then(setMethods).catch(e=>setMethodsError(e.message||'Unable to load payment methods.')).finally(()=>setMethodsLoading(false));},[owner]);
 useEffect(() => {
  if (!owner) return;
  let active = true;
  setPendingLoaded(false);
  setConfirmReset(false);
  pendingRef.current = null;
  setPending(undefined);
  AsyncStorage.getItem(pendingKey).then(value => {
   if (!active || !value) return;
   const saved = JSON.parse(value);
   pendingRef.current = saved;
   setPending(saved);
  }).catch(() => {
   if (active) setError('Unable to read the saved payment.');
  }).finally(() => {
   if (active) setPendingLoaded(true);
  });
  return () => { active = false; };
 }, [owner, pendingKey]);
 const eligible=methods.filter(m=>['cod','razorpay','payu'].includes(m.type)&&cart.every(i=>m.type==='cod'?i.product.codAvailable===true:i.product.prepaidAvailable!==false));
 const selected=eligible.find(m=>m.code===method)||eligible[0];const postal=same?f.billingPostalCode:f.postalCode;
 useEffect(()=>{let cancelled=false;setQuote(undefined);setQuoteError('');if(!/^\d{6}$/.test(postal)||!cart.length||!selected){setQuoting(false);return;}setQuoting(true);const t=setTimeout(()=>api.checkoutQuote({pincode:postal,state:same?f.billingState:f.state,items:orderItems(cart),paymentMethodCode:selected.code}).then(r=>{if(!cancelled)setQuote(r)}).catch(e=>{if(!cancelled)setQuoteError(e.message||'Unable to get a shipping quote. Please retry.')}).finally(()=>{if(!cancelled)setQuoting(false)}),450);return()=>{cancelled=true;clearTimeout(t)}},[postal,cart,selected?.code,same,f.billingState,f.state,quoteRevision]);
 const payload=()=>({items:orderItems(cart),checkout:checkoutAddress(f,same),paymentMethodCode:selected?.code,otpChallengeId:challenge});
 const finish=async(value:any)=>{const result=await api.createOrder(value);const orders=(result.orders||[result.order]).filter(Boolean);if(!orders.length)throw new Error('The server did not return an order confirmation.');setCompleted(orders);clearCart();setSession(null);pendingRef.current=null;setPending(undefined);await AsyncStorage.removeItem(pendingKey).catch(()=>{})};
 const savePayment=async(value:any)=>{pendingRef.current=value;setPending(value);await AsyncStorage.setItem(pendingKey,JSON.stringify(value))};
 const validate=()=>{if(!cart.length)throw new Error('Your cart is empty');if(!selected)throw new Error('No payment method is available for this cart');validateCheckoutAddress(payload().checkout);if(!quote||quoting)throw new Error('Wait for a valid shipping quote');if(selected.type==='cod'&&quote.codAvailable===false)throw new Error('Cash on delivery is unavailable for this address')};
 const sendOtp=async()=>{setBusy(true);setError('');try{validate();const r=await api.orderOtp({});setChallenge(r.challengeId);setVerified(false);setOtp('')}catch(e:any){setError(e.message)}finally{setBusy(false)}};
 const place=async()=>{if(submitting.current||pendingRef.current||!pendingLoaded)return;submitting.current=true;setBusy(true);setError('');try{validate();const value=payload();if(selected.type==='cod'){if(!challenge||!/^[0-9]{6}$/.test(otp))throw new Error('Request and enter the email OTP');if(!verified){await api.orderOtp({challengeId:challenge,otp});setVerified(true)}await finish(value)}else{const data=selected.type==='razorpay'?await api.razorpay(value):await api.payu({...value,firstname:f.name,phone:f.phone});await savePayment({payload:value,type:selected.type,data});setSession({type:selected.type,data,name:f.name,email:f.email,phone:f.phone})}}catch(e:any){setError(e.message)}finally{setBusy(false);submitting.current=false}};
 const paymentComplete=async(r:any)=>{setSession(null);if(!r.ok){setError(r.error||'Payment was unsuccessful');return;}if(submitting.current)return;submitting.current=true;setBusy(true);try{const current=pendingRef.current;if(!current)throw new Error('Payment session is unavailable. Reopen checkout to recover it.');if(!paymentMatches(current,r))throw new Error('The payment response does not match this checkout.');const value={...current.payload,...(current.type==='payu'?{payuTxnId:r.txnid}:{razorpayOrderId:r.razorpayOrderId,razorpayPaymentId:r.razorpayPaymentId,razorpaySignature:r.razorpaySignature})};await savePayment({...current,verifiedPayload:value});await finish(value)}catch(e:any){setError(`Payment received; order confirmation needs a retry. ${e.message}`)}finally{submitting.current=false;setBusy(false)}};
 const recover = async () => {
  const current = pendingRef.current;
  if (submitting.current || !current) return;
  submitting.current = true;
  setBusy(true);
  setError('');
  setConfirmReset(false);
  try {
   if (current.verifiedPayload) {
    await finish(current.verifiedPayload);
   } else if (current.type === 'payu') {
    const txnid = current.data.fields.txnid;
    const result = await api.payuStatus(txnid);
    if (result.status !== 'success') throw new Error('Payment is not confirmed yet. Try again or contact support.');
    const value = {...current.payload, payuTxnId: txnid};
    await savePayment({...current, verifiedPayload: value});
    await finish(value);
   } else {
    setSession({type: current.type, data: current.data, name: f.name, email: f.email, phone: f.phone});
   }
  } catch (e: any) {
   setError(e.message);
  } finally {
   submitting.current = false;
   setBusy(false);
  }
 };
 const resetPayment = async () => {
  const current = pendingRef.current;
  if (submitting.current || !current || current.verifiedPayload) return;
  submitting.current = true;
  setBusy(true);
  setError('');
  try {
   if (current.type === 'payu') {
    const txnid = current.data.fields.txnid;
    const result = await api.payuStatus(txnid);
    if (result.status === 'success') {
     const value = {...current.payload, payuTxnId: txnid};
     await savePayment({...current, verifiedPayload: value});
     await finish(value);
     return;
    }
   }
   await AsyncStorage.removeItem(pendingKey);
   pendingRef.current = null;
   setPending(undefined);
   setSession(null);
  } catch (e: any) {
   setError(e.message || 'Unable to reset the pending payment.');
  } finally {
   setConfirmReset(false);
   setBusy(false);
   submitting.current = false;
  }
 };
 if(!ready)return <Screen title="Checkout" back loading>{null}</Screen>;if(!customer)return null;
 if (completed.length) return (
  <Screen title="Order confirmed" back>
   <ScrollView contentContainerStyle={s.content}>
    <View style={s.card}>
     <Text accessibilityRole="header" style={s.heading}>Order confirmed</Text>
     <Text>Thank you, {customer.name.trim().split(/\s+/)[0]}! Your order{completed.length > 1 ? 's have' : ' has'} been placed.</Text>
    </View>
    {!!confirmationError && <Text accessibilityRole="alert" style={s.error}>{confirmationError}</Text>}
    {completed.map(order => <View key={order._id} style={s.order}>
     <View style={s.card}>
      <Text accessibilityRole="header" style={s.heading}>{order.orderNumber}</Text>
      <Text style={s.link}>Order status · {order.status || 'Pending'}</Text>
      <Button title="Track order" variant="outline" icon="navigate-outline" onPress={() => router.push({ pathname: '/order/[id]', params: { id: order._id, number: order.orderNumber, view: 'tracking' } })} />
     </View>
     <OrderSummary
      order={order}
      logo={store.settings.logoUrl || store.settings.footerLogoUrl}
      showItems
      showInvoice
      onProduct={id => router.push({ pathname: '/product/[id]', params: { id } })}
      onLink={url => { void Linking.openURL(url).catch(() => setConfirmationError('Could not open the delivery address.')); }}
     />
    </View>)}
    <Button title="View my orders" onPress={() => router.replace('/orders')} />
    <Button title="Continue shopping" variant="outline" onPress={() => router.replace('/(tabs)/shop')} />
   </ScrollView>
  </Screen>
 );
 const estimated=Number(quote?.total||0);
 const disabledReason=!pendingLoaded?'Checking for saved payments…':pending?'Resolve the saved payment to continue.':!cart.length?'Your cart is empty. Add a product before checkout.':methodsLoading?'Loading available payment methods…':methodsError?`Payment methods could not be loaded: ${methodsError}`:!eligible.length?'No payment methods are available for this cart.':!/^\d{6}$/.test(postal)?'Enter a valid 6-digit shipping pincode to get a quote.':quoteError?`Shipping quote failed: ${quoteError}`:quoting?'Getting your shipping quote…':!quote?'A shipping quote is not available yet. Check the address and try again.':selected?.type==='cod'&&quote.codAvailable===false?'Cash on delivery is unavailable for this address. Choose another payment method.':'';
 return <Screen title="Checkout" back><KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>

 <Text style={s.heading}>Contact</Text><Field label="Full name" value={f.name} onChangeText={name=>setF(x=>({...x,name}))}/><Field label="Account email" value={f.email} editable={false}/><Field label="Phone" value={f.phone} onChangeText={phone=>setF(x=>({...x,phone}))} keyboardType="phone-pad"/>
 <Text style={s.heading}>Billing address</Text><ScrollView horizontal contentContainerStyle={{gap:8}}>{customer.addresses?.map((a,i)=><Chip key={a._id||i} label={a.label} onPress={()=>useAddress(a)}/>)}</ScrollView>
 {(['billingAddress','billingCity','billingState','billingPostalCode'] as const).map(k=><Field key={k} label={{billingAddress:'Street address',billingCity:'City',billingState:'State',billingPostalCode:'Pincode'}[k]} value={f[k]} onChangeText={v=>setF(x=>({...x,[k]:v}))} keyboardType={k==='billingPostalCode'?'number-pad':'default'}/>)}
 <Pressable onPress={()=>setSame(v=>!v)}><Text style={s.link}>{same?'☑':'☐'} Ship to billing address</Text></Pressable>
 {!same&&(['shippingAddress','city','state','postalCode'] as const).map(k=><Field key={k} label={{shippingAddress:'Shipping street address',city:'City',state:'State',postalCode:'Pincode'}[k]} value={f[k]} onChangeText={v=>setF(x=>({...x,[k]:v}))} keyboardType={k==='postalCode'?'number-pad':'default'}/>)}
 <Text style={s.heading}>Payment</Text>{eligible.map(m=><Pressable key={m.code} onPress={()=>{setMethod(m.code);setError('')}} style={[s.card,m.code===selected?.code&&{borderColor:colors.primary}]}><Text style={s.link}>{m.code===selected?.code?'●':'○'} {m.name}</Text>{m.instructions&&<Text>{m.instructions}</Text>}</Pressable>)}{!eligible.length&&<Text>No payment methods are available for this cart.</Text>}
 {selected?.type==='cod'&&<View style={s.card}><Text>Verify your account email to confirm cash on delivery.</Text><Button title={challenge?'Resend email OTP':'Send email OTP'} variant="outline" loading={busy} onPress={sendOtp}/>{challenge&&<Field label="6-digit OTP" value={otp} onChangeText={v=>{setOtp(v.replace(/\D/g,'').slice(0,6));setVerified(false)}} keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code"/>}</View>}
 {methodsError&&<Button title="Retry payment methods" variant="outline" onPress={async()=>{setMethodsLoading(true);setMethodsError('');try{setMethods(await api.paymentMethods())}catch(e:any){setMethodsError(e.message)}finally{setMethodsLoading(false)}}}/>}
 {quoteError&&<Button title="Retry delivery quote" variant="outline" onPress={()=>setQuoteRevision(v=>v+1)}/>}
 {methodsLoading&&<ActivityIndicator/>}{quoting&&<ActivityIndicator/>}{quote&&<View style={s.card}><Text>Products: {money(quote.subtotal)}</Text><Text>Shipping: {money(quote.shippingAmount)}</Text><Text>COD charge: {money(quote.codCharge)}</Text><Text>Discount: −{money(quote.discountTotal)}</Text><Text style={s.heading}>Total: {money(estimated)}</Text></View>}{pending && (
  <View style={s.card}>
   <Text style={s.heading}>Pending payment</Text>
   <Button title={pending.verifiedPayload ? "Retry order confirmation" : "Resume / confirm payment"} loading={busy} onPress={recover} />
   {!pending.verifiedPayload && (
    confirmReset ? (
     <>
      <Text>Reset only if you weren’t charged. If you were charged, resume or confirm the saved payment.</Text>
      <Button title="I wasn’t charged. Reset payment" variant="outline" loading={busy} onPress={resetPayment} />
      <Button title="Keep pending payment" variant="outline" disabled={busy} onPress={() => setConfirmReset(false)} />
     </>
    ) : <Button title="Reset unpaid payment" variant="outline" disabled={busy} onPress={() => setConfirmReset(true)} />
   )}
  </View>
 )}{error&&<Text style={s.error}>{error}</Text>}{disabledReason&&<Text accessibilityRole="alert" style={s.blockedReason}>{disabledReason}</Text>}<Button title={selected?.type==='cod'?'Confirm order':'Continue to payment'} loading={busy} disabled={Boolean(disabledReason)} onPress={place}/>
 </ScrollView></KeyboardAvoidingView><PaymentSheet session={session} onComplete={paymentComplete} onCancel={()=>{setSession(null);setError('Payment closed. Resume it or reset the unpaid attempt.')}}/></Screen>;
}
const s=StyleSheet.create({order:{gap:12},content:{padding:20,gap:14,paddingBottom:40,width:'100%',maxWidth:720,alignSelf:'center'},heading:{fontSize:20,fontWeight:'900',color:colors.ink},card:{backgroundColor:'white',padding:16,borderRadius:15,gap:12,borderWidth:1,borderColor:colors.line},link:{color:colors.primary,fontWeight:'800'},error:{backgroundColor:'#fff0f0',color:colors.danger,padding:14,borderRadius:12},blockedReason:{backgroundColor:'#fff6e8',color:'#805013',padding:12,borderRadius:12,lineHeight:20}});
