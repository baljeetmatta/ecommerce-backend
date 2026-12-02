import{f as r,j as e}from"./index-BXgEXkJ2.js";/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const d=r("CarFront",[["path",{d:"m21 8-2 2-1.5-3.7A2 2 0 0 0 15.646 5H8.4a2 2 0 0 0-1.903 1.257L5 10 3 8",key:"1imjwt"}],["path",{d:"M7 14h.01",key:"1qa3f1"}],["path",{d:"M17 14h.01",key:"7oqj8z"}],["rect",{width:"18",height:"8",x:"3",y:"10",rx:"2",key:"a7itu8"}],["path",{d:"M5 18v2",key:"ppbyun"}],["path",{d:"M19 18v2",key:"gy7782"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const l=r("Lock",[["rect",{width:"18",height:"11",x:"3",y:"11",rx:"2",ry:"2",key:"1w4ew1"}],["path",{d:"M7 11V7a5 5 0 0 1 10 0v4",key:"fwvmzm"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const y=r("MessageCircle",[["path",{d:"M7.9 20A9 9 0 1 0 4 16.1L2 22Z",key:"vv11sd"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const u=r("RotateCw",[["path",{d:"M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8",key:"1p45f6"}],["path",{d:"M21 3v5h-5",key:"1q7to0"}]]),x=[{title:"Free Shipping",text:"Free delivery for orders above your store threshold.",match:/shipping|delivery/i,Icon:d,tone:"shipping"},{title:"Secure Payments",text:"Encrypted checkout for every order.",match:/payment|secure/i,Icon:l,tone:"payments"},{title:"Easy Returns",text:"Simple exchanges and refunds with clear tracking.",match:/return|exchange|refund/i,Icon:u,tone:"returns"},{title:"24/7 Support",text:"Fast help for product, delivery, and return questions.",match:/support|24\/7/i,Icon:y,tone:"support"}];function k({items:n}){const a=Array.isArray(n)?n:[];return e.jsxs("section",{className:"shopSection shopBenefits","aria-labelledby":"shop-benefits-title",children:[e.jsx("h2",{id:"shop-benefits-title",children:"Why shop with us"}),e.jsx("ul",{children:x.map(({title:i,text:h,match:c,Icon:p,tone:o})=>{const t=a.find(s=>c.test((s==null?void 0:s.title)||""));return e.jsxs("li",{className:`shopBenefits-${o}`,children:[e.jsx(p,{size:26,"aria-hidden":"true"}),e.jsx("strong",{children:(t==null?void 0:t.title)||i}),e.jsx("p",{children:(t==null?void 0:t.text)||h})]},o)})})]})}export{y as M,k as S};
