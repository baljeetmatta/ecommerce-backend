import { CarFront, Lock, MessageCircle, RotateCw } from "lucide-react";
import "../styles/shop-benefits.css";

const benefits = [
  { title: "Free Shipping", text: "Free delivery for orders above your store threshold.", match: /shipping|delivery/i, Icon: CarFront, tone: "shipping" },
  { title: "Secure Payments", text: "Encrypted checkout for every order.", match: /payment|secure/i, Icon: Lock, tone: "payments" },
  { title: "Easy Returns", text: "Simple exchanges and refunds with clear tracking.", match: /return|exchange|refund/i, Icon: RotateCw, tone: "returns" },
  { title: "24/7 Support", text: "Fast help for product, delivery, and return questions.", match: /support|24\/7/i, Icon: MessageCircle, tone: "support" },
];

export default function ShopBenefits({ items }) {
  const configured = Array.isArray(items) ? items : [];
  return (
    <section className="shopSection shopBenefits" aria-labelledby="shop-benefits-title">
      <h2 id="shop-benefits-title">Why shop with us</h2>
      <ul>
        {benefits.map(({ title, text, match, Icon, tone }) => {
          const item = configured.find(item => match.test(item?.title || ""));
          return (
            <li key={tone} className={`shopBenefits-${tone}`}>
              <Icon size={26} aria-hidden="true" />
              <strong>{item?.title || title}</strong>
              <p>{item?.text || text}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
