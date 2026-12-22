import { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { Text } from "@/components/Typography";
import { api } from "@/lib/api";
import { Button, DataRow, EmptyState, Field, Notice, SelectChips } from "@/components/Ui";
export default function SupportScreen({ onDetailChange, role, withAction, busy, orders = [] }) {
  const [tickets, setTickets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ subject: "", message: "", category: "general", priority: "normal", orderId: "" });
  const [attachments, setAttachments] = useState([]);
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const load = async () => { try { setTickets(await api.tickets(role)); } catch (e) { setError(e.message); } };
  useEffect(() => { load(); }, [role]);
  const update = (key, value) => setForm(f => ({ ...f, [key]: value }));
  const ticket = tickets.find(t => t._id === selected);
  useEffect(() => {
    onDetailChange?.(ticket ? () => { setSelected(null); setAttachments([]); } : null, false);
    return () => onDetailChange?.(null);
  }, [ticket, onDetailChange]);
  const run = async (action) => { try { setError(""); await withAction(action); await load(); } catch (e) { setError(e.message); } };
  return <View style={{ gap: 13 }}>
    <Text style={{ fontSize: 22, fontWeight: "800" }}>Help & support</Text><Notice message={error} error />
    {ticket ? <>
      <DataRow title={ticket.subject} subtitle={ticket.ticketNumber} status={ticket.status} />
      {(ticket.messages || []).map((m, i) => <View key={m._id || i} style={{ backgroundColor: "white", padding: 12, gap: 6, borderRadius: 12 }}><Text style={{ fontWeight: "800" }}>{m.authorName}</Text><Text>{m.message}</Text>{(m.attachments || []).map(url => <Image key={url} source={{ uri: url }} style={{ height: 180 }} resizeMode="contain" />)}</View>)}
      {!["Resolved", "Closed"].includes(ticket.status) && <><Field label="Reply" value={reply} onChangeText={setReply} multiline /><Button title="Send reply" disabled={!reply.trim() && !attachments.length} loading={busy} onPress={() => run(async () => { await api.replyTicket(role, ticket._id, { message: reply, attachments }); setReply(""); setAttachments([]); })} /></>}
    </> : <>
      <Field label="Subject" value={form.subject} onChangeText={v => update("subject", v)} />
      <Field label="Issue details" value={form.message} onChangeText={v => update("message", v)} multiline />
      <SelectChips label="Category" value={form.category} options={["general", "order", "return", "payment", "kyc", "product", "payout", "account", "other"].map(s => [s, s])} onChange={v => update("category", v)} />
      <SelectChips label="Priority" value={form.priority} options={["low", "normal", "high", "urgent"].map(s => [s, s])} onChange={v => update("priority", v)} />
      <SelectChips label="Related order (optional)" value={form.orderId} options={[["", "None"], ...orders.map(o => [o._id, o.orderNumber])]} onChange={v => update("orderId", v)} />
      <Button title="Create ticket" loading={busy} disabled={!form.subject.trim() || !form.message.trim()} onPress={() => run(async () => { await api.createTicket(role, { ...form, attachments }); update("subject", ""); update("message", ""); setAttachments([]); })} />
      {tickets.map(t => <DataRow key={t._id} title={t.subject} subtitle={t.ticketNumber} status={t.status} onPress={() => { setSelected(t._id); setAttachments([]); }} />)}
      {!tickets.length && <EmptyState title="No tickets yet" detail="Submit your question above and follow the replies here." />}
    </>}
    {(!ticket || !["Resolved", "Closed"].includes(ticket.status)) && <Button title={`Attach image (${attachments.length}/6)`} outline disabled={attachments.length >= 6} loading={busy} onPress={() => run(async () => { const result = await api.uploadImage(); if (result) setAttachments(a => [...a, result.url]); })} />}
    {attachments.map((url, i) => <Button key={url} title={`Remove attachment ${i + 1}`} outline onPress={() => setAttachments(a => a.filter(v => v !== url))} />)}
    <Button title="Refresh tickets" outline onPress={load} />
  </View>;
}
