import { useEffect, useState } from "react";
import { api } from "../services/api.js";

export default function SellerPickupVerification({ seller, manual = false }) {
  if (seller.approvalStatus !== "approved" || seller.shippingMode !== "shiprocket") return null;

  const address = seller.pickupSameAsBusiness === false
    ? [seller.pickupAddress, seller.pickupCity, seller.pickupState, seller.pickupPinCode]
    : [seller.address, seller.city, seller.state, seller.pinCode];
  const key = JSON.stringify([seller._id || seller.id, seller.mobile, ...address]);
  return <PickupCheck key={key} address={address.filter(Boolean).join(", ")} manual={manual} />;
}

function PickupCheck({ address, manual }) {
  const [result, setResult] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(!manual);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (manual) return;
    let active = true;
    api.sellerPickupVerification()
      .then((value) => { if (active) setResult(value); })
      .catch((failure) => { if (active) setError(failure.message); })
      .finally(() => { if (active) setLoadingStatus(false); });
    return () => { active = false; };
  }, [manual]);

  const check = async () => {
    setBusy(true);
    setError("");
    try {
      setResult(await api.sellerPickupVerification(true));
    } catch (failure) {
      setResult(null);
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  if (manual) {
    return (
      <div className="sellerPickupVerification">
        <button className="secondaryButton" type="button" disabled={busy} onClick={check}>
          {busy ? "Checking pickup verification…" : "Check pickup verification"}
        </button>
        {result && <p role="status">{result.message || `Pickup status: ${result.status}`}</p>}
        {error && <p className="errorText" role="alert">{error}</p>}
      </div>
    );
  }

  if (result?.status === "verified" || loadingStatus) return null;

  return (
    <section className="panel sellerPickupVerification" aria-label="Pickup address verification">
      <div className="panelHeader">
        <h3>Shiprocket pickup verification</h3>
        {result && <span className="status pending">Unverified</span>}
      </div>
      {address && <p>{address}</p>}
      {result?.message && <p role="status">{result.message}</p>}
      {error && <p className="errorText" role="alert">{error}</p>}
      <button className="secondaryButton" type="button" disabled={busy} onClick={check}>
        {busy ? "Registering & checking…" : "Register & verify pickup address"}
      </button>
    </section>
  );
}
