import { useEffect, useRef } from "react";
import { api } from "../services/api.js";

const validProductId = (id) => typeof id === "string" && /^[a-f\d]{24}$/i.test(id);
const pendingImpressions = new Set();
let flushTimer;

function flushImpressions() {
  window.clearTimeout(flushTimer);
  flushTimer = undefined;
  const ids = [...pendingImpressions];
  pendingImpressions.clear();
  for (let start = 0; start < ids.length; start += 50) {
    api.recordProductEngagement("impressions", ids.slice(start, start + 50)).catch(() => {});
  }
}

export function recordProductClick(productId) {
  if (validProductId(productId)) {
    api.recordProductEngagement("clicks", [productId]).catch(() => {});
  }
}

export function useProductImpression(productId) {
  const ref = useRef(null);
  const recordedProduct = useRef(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || !validProductId(productId) || recordedProduct.current === productId ||
        typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < 0.5 || recordedProduct.current === productId) return;
      recordedProduct.current = productId;
      observer.disconnect();
      pendingImpressions.add(productId);
      if (flushTimer === undefined) flushTimer = window.setTimeout(flushImpressions, 150);
    }, { threshold: 0.5 });

    observer.observe(element);
    return () => observer.disconnect();
  }, [productId]);

  return ref;
}
