import { useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/Typography";
import { Button, DataRow, Field, Notice, SelectChips } from "@/components/Ui";
import { api } from "@/lib/api";
import { taskTones } from "@/theme";

const addressFields = [
  ["houseNumber", "House / building / flat", "home-outline", taskTones.violet],
  ["roadArea", "Road / area / colony", "navigate-outline", taskTones.blue],
  ["city", "City", "business-outline", taskTones.blue],
  ["state", "State", "map-outline", taskTones.violet],
  ["pinCode", "PIN code", "location-outline", taskTones.amber],
];

export default function AddressScreen({ role, user, withAction, busy }) {
  const [form, setForm] = useState({ houseNumber: user.houseNumber || "", roadArea: user.roadArea || "", city: user.city || "", state: user.state || "", pinCode: user.pinCode || "", pickupSameAsBusiness: user.pickupSameAsBusiness !== false, pickupAddress: user.pickupAddress || "", pickupCity: user.pickupCity || "", pickupState: user.pickupState || "", pickupPinCode: user.pickupPinCode || "" });
  const [proof, setProof] = useState(null);
  const [history, setHistory] = useState({ items: [], page: 1, pages: 1 });
  const [error, setError] = useState("");
  const load = async (page = 1) => { try { setHistory(await api.addressChanges(role, page)); } catch (e) { setError(e.message); } };
  useEffect(() => { load(); }, [role]);
  const update = (key, value) => setForm(f => ({ ...f, [key]: value }));
  const run = async action => { try { setError(""); await withAction(action); } catch (e) { setError(e.message); } };
  return <View style={{ gap: 13 }}>
    <Text style={{ fontSize: 22, fontWeight: "800" }}>Request address change</Text><Notice message="Address changes need proof and administrator approval." /><Notice message={error} error />
    {addressFields.map(([key, label, icon, tone]) => <Field key={key} label={label} icon={icon} tone={tone} value={form[key]} onChangeText={v => update(key, v)} />)}
    <Button title="Look up PIN code" icon="search-outline" tone={taskTones.blue} outline loading={busy} onPress={() => run(async () => { const result = await api.pincode(role, form.pinCode); setForm(f => ({ ...f, city: result.city || f.city, state: result.state || f.state })); })} />
    {role === "seller" && <><SelectChips label="Pickup same as business address" value={form.pickupSameAsBusiness} options={[[true, "Yes"], [false, "No"]]} onChange={v => update("pickupSameAsBusiness", v)} />{!form.pickupSameAsBusiness && ["pickupAddress", "pickupCity", "pickupState", "pickupPinCode"].map(key => <Field key={key} label={key.replace(/([A-Z])/g, " $1")} value={form[key]} onChangeText={v => update(key, v)} />)}</>}
    <Button title={proof ? proof.name : "Upload address proof"} icon={proof ? "document-text-outline" : "cloud-upload-outline"} tone={taskTones.amber} outline loading={busy} onPress={() => run(async () => { const result = await api.uploadProof(role); if (result) setProof(result); })} />
    <Button title="Submit for review" icon="send-outline" color={taskTones.violet.color} loading={busy} disabled={!proof} onPress={() => run(async () => { await api.requestAddressChange(role, { address: form, proofId: proof.id }); setProof(null); await load(); })} />
    {history.items.map(item => <DataRow key={item._id} title="Address change" status={item.status} icon="document-text-outline" tone={taskTones.violet} subtitle={`${item.proposed?.address} · ${item.reviewNote || "Awaiting review"}`} />)}
    <Button title="Previous requests" icon="chevron-back-outline" tone={taskTones.blue} outline disabled={history.page <= 1} onPress={() => load(history.page - 1)} />
    <Button title="Next requests" icon="chevron-forward-outline" tone={taskTones.blue} outline disabled={history.page >= history.pages} onPress={() => load(history.page + 1)} />
  </View>;
}
