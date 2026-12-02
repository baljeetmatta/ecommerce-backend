export type CheckoutFields={name:string;email:string;phone:string;billingAddress:string;billingCity:string;billingState:string;billingPostalCode:string;shippingAddress:string;city:string;state:string;postalCode:string};
export function checkoutAddress(fields:CheckoutFields,sameAsBilling:boolean):CheckoutFields {
 const value=Object.fromEntries(Object.entries(fields).map(([key,value])=>[key,String(value??'').trim()])) as CheckoutFields;
 return sameAsBilling?{...value,shippingAddress:value.billingAddress,city:value.billingCity,state:value.billingState,postalCode:value.billingPostalCode}:value;
}
export function validateCheckoutAddress(value:CheckoutFields) {
 const labels:Record<keyof CheckoutFields,string>={name:'full name',email:'email',phone:'phone',billingAddress:'billing street address',billingCity:'billing city',billingState:'billing state',billingPostalCode:'billing pincode',shippingAddress:'shipping street address',city:'shipping city',state:'shipping state',postalCode:'shipping pincode'};
 const missing=(Object.keys(labels) as (keyof CheckoutFields)[]).filter(key=>!value[key]);
 if(missing.length)throw new Error(`Complete: ${missing.map(key=>labels[key]).join(', ')}.`);
 if(!/^[1-9]\d{5}$/.test(value.billingPostalCode)||!/^[1-9]\d{5}$/.test(value.postalCode))throw new Error('Enter valid 6-digit pincodes.');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email))throw new Error('Enter a valid account email.');
 if(value.phone.replace(/\D/g,'').length<10)throw new Error('Enter a valid phone number.');
}
export const paymentMatches=(session:{type:string;data:any},result:any)=>session.type==='payu'?result.source==='hrbasket-payu'&&result.txnid===session.data.fields?.txnid:result.razorpayOrderId===session.data.orderId&&Boolean(result.razorpayPaymentId&&result.razorpaySignature);
