import { useEffect, useState } from "react";
import { Modal, Platform, View } from "react-native";
import { Text } from "@/components/Typography";
import { WebView } from "react-native-webview";
import { api } from "@/lib/api";
import { Button, Field, Notice, SelectChips } from "@/components/Ui";
const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
export default function FundWalletScreen({ role, user, withAction, busy }) {
  const [methods, setMethods] = useState([]);
  const [rules, setRules] = useState({ minimum: 500, increment: 500, maximum: 1000000 });
  const [amount, setAmount] = useState(""); const [method, setMethod] = useState("");
  const [error, setError] = useState(""); const [html, setHtml] = useState(""); const [payment, setPayment] = useState(null);
  useEffect(() => { api.walletMethods(role).then(result => { setMethods(result.methods); setRules(result.fundingRules); setMethod(result.methods[0]?.code || ""); }).catch(e => setError(e.message)); }, [role]);
  const verify = async payload => {
    try { setError(""); await withAction(() => api.verifyWalletPayment(role, payload), "Payment verified and wallet refreshed."); setHtml(""); setPayment(null); }
    catch (e) { setError(e.message); }
  };
  const pay = async () => {
    try {
      setError("");
      const value = Number(amount);
      if (!Number.isSafeInteger(value) || value < rules.minimum || (value - rules.minimum) % rules.increment !== 0 || value > rules.maximum) throw new Error(`Add at least ₹${rules.minimum}, in increments of ₹${rules.increment}.`);
      const result = await withAction(() => api.createWalletPayment(role, { amount: value, paymentMethodCode: method }));
      setPayment(result);
      if (result.gateway === "razorpay") {
        const options = { key: result.keyId, order_id: result.orderId, amount: result.amount, currency: result.currency, name: result.merchantName, prefill: { name: user.name || user.fullName, email: user.email, contact: user.mobile } };
        if (Platform.OS === "web") {
          if (!window.Razorpay) await new Promise((resolve, reject) => { const script = document.createElement("script"); script.src = "https://checkout.razorpay.com/v1/checkout.js"; script.onload = resolve; script.onerror = () => reject(new Error("Unable to load payment provider.")); document.head.appendChild(script); });
          const checkout = new window.Razorpay({ ...options, handler: response => verify({ ...response, paymentMethodCode: method }), modal: { ondismiss: () => setError("Payment closed. No credit is applied until verified.") } });
          checkout.on("payment.failed", response => setError(response.error?.description || "Payment failed.")); checkout.open();
        } else {
          const serialized = JSON.stringify(options).replace(/</g, "\\u003c");
          setHtml(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"/><script src="https://checkout.razorpay.com/v1/checkout.js"></script></head><body><script>var options=${serialized};options.handler=function(r){window.ReactNativeWebView.postMessage(JSON.stringify(r));};options.modal={ondismiss:function(){window.ReactNativeWebView.postMessage(JSON.stringify({cancelled:true}));}};var r=new Razorpay(options);r.on('payment.failed',function(e){window.ReactNativeWebView.postMessage(JSON.stringify({error:e.error.description}));});r.open();</script></body></html>`);
        }
      } else {
        const fields = Object.entries(result.fields || {}).map(([name, value]) => `<input type="hidden" name="${escape(name)}" value="${escape(value)}"/>`).join("");
        const action = result.action || result.url;
        if (!/^https:\/\//i.test(action || "")) throw new Error("Payment provider returned an invalid checkout URL.");
        if (Platform.OS === "web") { const form = document.createElement("form"); form.method = "POST"; form.action = action; form.target = "_blank"; for (const [name, value] of Object.entries(result.fields || {})) { const input = document.createElement("input"); input.type = "hidden"; input.name = name; input.value = String(value); form.appendChild(input); } document.body.appendChild(form); form.submit(); form.remove(); }
        else setHtml(`<!doctype html><html><body><form method="POST" action="${escape(action)}">${fields}</form><script>document.forms[0].submit()</script></body></html>`);
      }
    } catch (e) { setError(e.message); }
  };
  return <View style={{ gap: 13 }}><Text style={{ fontSize: 22, fontWeight: "800" }}>Add money</Text><Notice message={error} error /><Notice message={`Minimum ₹${rules.minimum}; increments ₹${rules.increment}; maximum ₹${rules.maximum}. Wallet credit follows server verification.`} /><Field label="Amount (₹)" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} /><SelectChips label="Payment gateway" options={methods.map(m => [m.code, m.name])} value={method} onChange={setMethod} /><Button title="Continue to payment" disabled={!method || !!payment} loading={busy} onPress={pay} />
    {payment && <><Button title="Verify completed PayU payment" outline disabled={!payment.fields?.txnid} loading={busy} onPress={() => verify({ payuTxnId: payment.fields.txnid })} /><Button title="Start another payment" outline onPress={() => { setPayment(null); setHtml(""); }} /></>}
    <Modal visible={!!html} onRequestClose={() => setHtml("")} animationType="slide"><View style={{ flex: 1, paddingTop: 45 }}><Button title="Close checkout" outline onPress={() => setHtml("")} /><WebView source={{ html, baseUrl: "https://hrsbasket.com" }} originWhitelist={["https://*", "about:blank"]} onError={() => setError("Checkout could not load. Check your connection and retry verification before paying again.")} onMessage={event => { try { const response = JSON.parse(event.nativeEvent.data); if (response.cancelled || response.error) { setHtml(""); setError(response.error || "Payment closed."); return; } if (payment?.orderId !== response.razorpay_order_id) throw new Error("Payment order does not match checkout."); verify({ ...response, paymentMethodCode: method }); } catch (e) { setError(e.message); } }} /></View></Modal>
  </View>;
}
