export type Category = { _id: string; name: string; slug?: string; imageUrl?: string; isActive?: boolean; parent?: string | { _id: string; name?: string } | null; children?: Category[] };
export type Variant = { sku?: string; name?: string; price?: number; stock?: number; backOrderAllowed?: boolean; attributes?: Record<string,string> };
export type ProductSeller = { _id?: string; id?: string; name?: string; businessName?: string; companyName?: string; sellerNumber?: string; approvalStatus?: string };
export type SellerStore = ProductSeller & { city?: string; state?: string; profileImage?: string; createdAt?: string; averageRating?: number; reviewCount?: number; mobile?: string };
export type Product = {
 _id: string; name: string; sku?: string; description?: string; detailedDescription?: string; shortDescription?: string;
 price: number; offerPrice?: number; gstRate?: number; priceIncludesTax?: boolean; mainImage?: string; imageVariants?: Record<string,string>;
 media?: { type: 'image'|'video'; url: string; isMain?: boolean }[]; category?: Category|string;
 manufacturerBrand?: string; hsnCode?: string; actualWeight?: number; weightUnit?: string; volumetricWeight?: number; length?: number; breadth?: number; height?: number; dimensionUnit?: string; warranty?: string; countryOfOrigin?: string; stock?: number; isStockManageable?: boolean; backOrderAllowed?: boolean; averageRating?: number; rating?: number; reviewCount?: number; variants?: Variant[]; variationOptions?: any[];
 displayType?: string; videoUrl?: string; isFeatured?: boolean; createdAt?: string;
 seller?: ProductSeller | string | null; codAvailable?: boolean; prepaidAvailable?: boolean;
 isReturnable?: boolean; returnDays?: number; shippingMode?: string;
};
export type CartItem = { key: string; product: Product; variant?: Variant; quantity: number };
export type Customer = { id?: string; _id?: string; name: string; email: string; phone?: string; gender?: string; addresses?: Address[]; storeCredit?: number };
export type Address = { _id?: string; label: string; line1: string; city: string; state: string; postalCode: string; country: string; isDefault?: boolean };
export type ReturnEvidence = { category: string; url: string };
export type OrderActivity = {
 status?: string; title?: string; activity?: string; 'sr-status-label'?: string;
 createdAt?: string; date?: string; updatedAt?: string; comment?: string; details?: string; location?: string;
};
export type OrderItem = {
 _id?: string; product?: Partial<Product> | string | null; productDetails?: Partial<Product>;
 seller?: { _id?: string; companyName?: string; businessName?: string };
 name: string; sku?: string; quantity: number; price: number; imageUrl?: string; sellerStatus?: string;
 deliveredAt?: string; returnWindowClosesAt?: string; returnApplicable?: boolean; returnDays?: number;
 returnRequest?: { status?: string; reason?: string; reviewNote?: string; evidence?: ReturnEvidence[] };
};
export type Order = {
 _id: string; orderNumber: string; status: string; createdAt: string; updatedAt?: string; grandTotal: number; items: OrderItem[];
 subtotal?: number; shippingTotal?: number; marketplaceFee?: number; taxTotal?: number;
 codCharge?: number; codChargePaidBy?: string; discountTotal?: number; discount?: number;
 payment?: { methodName?: string; methodCode?: string; provider?: string }; paymentStatus?: string;
 address?: { name?: string; phone?: string; email?: string; shippingAddress?: string; billingAddress?: string; line1?: string; city?: string; state?: string; postalCode?: string; country?: string };
 customer?: { name?: string; phone?: string; email?: string } | string;
 shipping?: { amount?: number; estimatedDelivery?: string; courierName?: string; awbCode?: string; trackingUrl?: string; trackingEvents?: OrderActivity[] };
 fulfillment?: { carrier?: string; trackingNumber?: string; deliveredAt?: string };
 timeline?: OrderActivity[]; invoiceNumber?: string; invoiceGeneratedAt?: string;
 invoiceStore?: { logoUrl?: string; shopName?: string };
};
export type OrderTracking = { awb?: string; currentStatus?: string; activities?: OrderActivity[]; order?: Order };
export type Storefront = { products: Product[]; featuredProducts: Product[]; featuredProductIds?: string[]; categories: Category[]; heroItems: any[]; banner?: any; contentSections?: any[]; productBanners?: any[]; productBannerColumns?: number; blogPosts?: any[]; paymentMethods?: any[]; shippingRules?: any[]; settings: Record<string,any>; firstOrderDiscount?: any };
