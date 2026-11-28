import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Phone,
  Truck,
  CheckCircle2,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  Mail,
  ShoppingBag,
  Check,
  Package,
  Tag,
  MessageSquareText,
  Palette,
  AlertCircle,
  Printer,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.js';
import { api } from '../services/api.js';
import { CartItem } from '../types.js';
import { parseColorOption } from '../utils/colorUtils.js';

const BD_DISTRICTS = [
  'Dhaka',
  'Chattogram',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Barishal',
  'Rangpur',
  'Mymensingh',
  'Gazipur',
  'Narayanganj',
  'Cumilla',
  'Cox’s Bazar',
  'Bogura',
  'Jessore',
  'Dinajpur',
  'Tangail',
  'Kushtia',
  'Feni',
  'Brahmanbaria',
  'Noakhali',
  'Pabna',
  'Jamalpur',
  'Faridpur',
  'Narsingdi',
  'Manikganj',
  'Munshiganj',
  'Sirajganj',
  'Other 64 Districts',
];

interface OrderCompleteSnapshot {
  orderNumber: string;
  orderDateStr: string;
  customerName: string;
  phone: string;
  email?: string;
  address: string;
  customerNote?: string;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  isFreeDelivery: boolean;
  total: number;
  items: {
    name: string;
    image: string;
    quantity: number;
    price: number;
    selectedColor?: string;
  }[];
  waUrl?: string;
}

interface BuyNowModalProps {
  onNavigate?: (view: string, param?: string) => void;
}

function formatOrderTimestamp(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hrs24 = date.getHours();
  const mins = String(date.getMinutes()).padStart(2, '0');
  const ampm = hrs24 >= 12 ? 'PM' : 'AM';
  const hrs12 = String(hrs24 % 12 || 12).padStart(2, '0');
  return `${dd}-${mm}-${yyyy} ${hrs12}:${mins} ${ampm}`;
}

export const BuyNowModal: React.FC<BuyNowModalProps> = ({ onNavigate }) => {
  const {
    isBuyNowModalOpen,
    setIsBuyNowModalOpen,
    checkoutPayload,
    clearCart,
    setCartCoupon,
    addMyOrderNumber,
    firebaseUser,
    userProfile,
    updateUserProfile,
    settings,
    formatPrice,
    t,
    showToast,
  } = useStore();

  const overlayScrollRef = useRef<HTMLDivElement | null>(null);

  const [singleQuantity, setSingleQuantity] = useState(1);
  const [itemColors, setItemColors] = useState<Record<number, string>>({});
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [district, setDistrict] = useState('Dhaka');
  const [area, setArea] = useState('');
  const [customerNote, setCustomerNote] = useState('');

  // Coupon state directly inside checkout
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponMessage, setCouponMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  const [loading, setLoading] = useState(false);
  const [orderCompleteData, setOrderCompleteData] = useState<OrderCompleteSnapshot | null>(null);

  // Lock background page scroll while full-screen checkout is active
  useEffect(() => {
    if (!isBuyNowModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isBuyNowModalOpen]);

  useEffect(() => {
    if (isBuyNowModalOpen && checkoutPayload && checkoutPayload.items.length > 0) {
      setSingleQuantity(checkoutPayload.items[0].quantity || 1);
      setOrderCompleteData(null);
      setCustomerNote('');

      const initialColors: Record<number, string> = {};
      checkoutPayload.items.forEach((it, idx) => {
        initialColors[idx] =
          it.selectedColor ||
          (it.product.colors && it.product.colors.length > 0 ? it.product.colors[0] : '');
      });
      setItemColors(initialColors);

      if (checkoutPayload.couponCode) {
        setCouponInput(checkoutPayload.couponCode);
        setAppliedCouponCode(checkoutPayload.couponCode);
        setCouponDiscount(checkoutPayload.discount || 0);
        setCouponMessage({
          text: `${checkoutPayload.couponCode} applied!`,
          isError: false,
        });
      } else {
        setCouponInput('');
        setAppliedCouponCode(null);
        setCouponDiscount(0);
        setCouponMessage(null);
      }

      if (firebaseUser || userProfile) {
        setCustomerName((prev) =>
          prev.trim() ? prev : userProfile?.displayName || firebaseUser?.displayName || ''
        );
        setEmail((prev) =>
          prev.trim() ? prev : userProfile?.email || firebaseUser?.email || ''
        );
        setPhone((prev) => (prev.trim() ? prev : userProfile?.phone || ''));
        setDistrict((prev) =>
          userProfile?.district && prev === 'Dhaka' ? userProfile.district : prev
        );
        setArea((prev) => (prev.trim() ? prev : userProfile?.area || ''));
        setAddress((prev) => (prev.trim() ? prev : userProfile?.address || ''));
      }

      overlayScrollRef.current?.scrollTo({ top: 0 });
    }
  }, [checkoutPayload, isBuyNowModalOpen]);

  if (
    !isBuyNowModalOpen ||
    (!orderCompleteData && (!checkoutPayload || checkoutPayload.items.length === 0))
  ) {
    return null;
  }

  const activeItems: CartItem[] = checkoutPayload?.items || [];
  const isSingleBuyNow = !checkoutPayload?.fromCart && activeItems.length === 1;
  const orderItems = isSingleBuyNow
    ? [{ ...activeItems[0], quantity: singleQuantity }]
    : activeItems;

  const subtotal = orderItems.reduce(
    (sum, item) => sum + item.product.discountPrice * item.quantity,
    0
  );
  const discount = Math.min(subtotal, couponDiscount);
  const deliveryCharge =
    district.toLowerCase() === 'dhaka'
      ? settings?.deliveryChargeInsideDhaka ?? 70
      : settings?.deliveryChargeOutsideDhaka ?? 120;
  const isFreeDelivery = Boolean(
    settings?.freeDeliveryEnabled && subtotal >= (settings?.freeDeliveryThreshold ?? 0)
  );
  const finalDeliveryCharge = isFreeDelivery ? 0 : deliveryCharge;
  const grandTotal = Math.max(0, subtotal - discount + finalDeliveryCharge);
  const totalQty = orderItems.reduce((sum, i) => sum + i.quantity, 0);

  const handleQuantityChange = async (delta: number) => {
    if (!isSingleBuyNow || !activeItems[0]) return;
    const maxStock = activeItems[0].product.stock;
    const newQ = singleQuantity + delta;
    if (newQ >= 1 && newQ <= maxStock) {
      setSingleQuantity(newQ);
      if (appliedCouponCode) {
        const nextSub = activeItems[0].product.discountPrice * newQ;
        try {
          const res = await api.validateCoupon(appliedCouponCode, nextSub);
          if (res.valid) {
            setCouponDiscount(res.discount);
            setCouponMessage({ text: res.message, isError: false });
          } else {
            setCouponDiscount(0);
            setAppliedCouponCode(null);
            setCouponMessage({ text: res.message, isError: true });
          }
        } catch {}
      }
    }
  };

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setValidatingCoupon(true);
    setCouponMessage(null);
    try {
      const res = await api.validateCoupon(code, subtotal);
      if (res.valid) {
        setCouponDiscount(res.discount);
        setAppliedCouponCode(code);
        setCouponInput(code);
        if (checkoutPayload?.fromCart) {
          setCartCoupon({ code, discount: res.discount });
        }
        setCouponMessage({ text: res.message, isError: false });
        showToast(t('Coupon applied successfully!', 'কুপন কোড প্রয়োগ হয়েছে!'));
      } else {
        setCouponDiscount(0);
        setAppliedCouponCode(null);
        if (checkoutPayload?.fromCart) {
          setCartCoupon(null);
        }
        setCouponMessage({ text: res.message, isError: true });
      }
    } catch {
      setCouponMessage({
        text: t('Could not verify coupon code', 'কুপন যাচাই করা যায়নি'),
        isError: true,
      });
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCouponCode(null);
    setCouponDiscount(0);
    setCouponInput('');
    setCouponMessage(null);
    if (checkoutPayload?.fromCart) {
      setCartCoupon(null);
    }
    showToast(t('Coupon cancelled', 'কুপন বাতিল করা হয়েছে'));
  };

  const handleDirectOrder = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!customerName.trim()) {
      showToast(t('Please enter your name', 'অনুগ্রহ করে আপনার নাম লিখুন'));
      return;
    }
    if (!phone.trim() || phone.length < 11) {
      showToast(
        t(
          'Please enter a valid 11-digit mobile number',
          'অনুগ্রহ করে সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন'
        )
      );
      return;
    }
    if (!address.trim() || address.trim().length < 3) {
      showToast(
        t(
          'Please enter your complete delivery address',
          'অনুগ্রহ করে সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন'
        )
      );
      return;
    }

    setLoading(true);

    const fullAddress = `${address.trim()}, ${area.trim() ? area.trim() + ', ' : ''}${district}`;
    const targetWhatsAppNumber = settings?.whatsappNumber || '01745329020';
    const cleanNumber = targetWhatsAppNumber.startsWith('88')
      ? targetWhatsAppNumber
      : `88${targetWhatsAppNumber}`;

    const cleanNote = customerNote.trim();
    const itemsSnapshot = orderItems.map((it, idx) => ({
      name: it.product.name,
      image: it.product.images[0] || '',
      quantity: it.quantity,
      price: it.product.discountPrice,
      selectedColor: (itemColors[idx] ?? it.selectedColor ?? '').trim() || undefined,
    }));

    try {
      const order = await api.createOrder({
        customerName: customerName.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        address: fullAddress,
        district,
        area: area.trim(),
        items: orderItems.map((it, idx) => ({
          productId: it.product.id,
          productName: it.product.name,
          price: it.product.discountPrice,
          originalPrice: it.product.price,
          quantity: it.quantity,
          image: it.product.images[0] || '',
          sku: it.product.sku,
          selectedColor: (itemColors[idx] ?? it.selectedColor ?? '').trim() || undefined,
        })),
        subtotal,
        discount,
        deliveryFee: finalDeliveryCharge,
        total: grandTotal,
        couponCode: appliedCouponCode || undefined,
        paymentMethod: 'cash_on_delivery',
        customerNote: cleanNote || undefined,
        internalNotes: email.trim()
          ? `Customer email: ${email.trim()}`
          : 'Direct order with Cash on Delivery.',
      });

      addMyOrderNumber(order.orderNumber);
      if (checkoutPayload?.fromCart) {
        clearCart();
      }

      if (firebaseUser && (firebaseUser.emailVerified || firebaseUser.phoneNumber)) {
        updateUserProfile({
          displayName: customerName.trim(),
          email: email.trim() || firebaseUser.email || '',
          phone: phone.trim(),
          district,
          area: area.trim(),
          address: address.trim(),
        }).catch(() => {});
      }

      const optionalWaMsg = encodeURIComponent(
        `Hello ${settings?.websiteName || 'Offer Flow'}, I placed order ${order.orderNumber} for ${grandTotal} BDT. Name: ${customerName.trim()}`
      );
      const waUrl = `https://wa.me/${cleanNumber}?text=${optionalWaMsg}`;

      setOrderCompleteData({
        orderNumber: order.orderNumber,
        orderDateStr: formatOrderTimestamp(new Date()),
        customerName: customerName.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        address: fullAddress,
        customerNote: cleanNote || undefined,
        subtotal,
        discount,
        deliveryFee: finalDeliveryCharge,
        isFreeDelivery,
        total: grandTotal,
        items: itemsSnapshot,
        waUrl,
      });

      overlayScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      showToast(t('Order placed successfully!', 'অর্ডার সফলভাবে গ্রহণ করা হয়েছে!'));
    } catch (err) {
      console.error('Order creation error', err);
      showToast(
        t(
          'Failed to place order. Please try again.',
          'অর্ডার গ্রহণ করা সম্ভব হয়নি, আবার চেষ্টা করুন।'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  // =========================================================================
  // FULL-SCREEN THANK YOU / ORDER SUMMARY PAGE (matches clean receipt layout)
  // =========================================================================
  if (orderCompleteData) {
    return (
      <div
        ref={overlayScrollRef}
        className="fixed inset-0 z-50 overflow-y-auto bg-white text-slate-800 animate-in fade-in duration-200"
      >
        {/* Minimal Full-Screen Top Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200 print:hidden">
          <div className="max-w-5xl mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setIsBuyNowModalOpen(false)}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-700 hover:text-rose-600 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t('Back to Store', 'স্টোরে ফিরে যান')}</span>
            </button>

            <span className="text-sm sm:text-base font-bold text-slate-900 truncate">
              {settings?.websiteName || 'Offer Flow'}
            </span>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('Print Receipt', 'প্রিন্ট')}</span>
            </button>
          </div>
        </header>

        <main className="max-w-4xl mx-auto px-4 sm:px-8 py-10 sm:py-14">
          {/* Centered Thank You Hero */}
          <div className="text-center space-y-2.5 pb-10">
            <div className="flex justify-center mb-3">
              <CheckCircle2 className="w-12 h-12 sm:w-14 sm:h-14 text-emerald-600 stroke-[1.75]" />
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold text-slate-900 tracking-tight">
              {t('Thank You for Your Order!', 'আপনার অর্ডারের জন্য ধন্যবাদ!')}
            </h1>
            <p className="text-base sm:text-xl font-bold text-slate-800">
              {t('Order Code:', 'অর্ডার কোড:')}{' '}
              <span className="text-emerald-600 font-bold tabular-nums">
                {orderCompleteData.orderNumber}
              </span>
            </p>
            <p className="text-xs sm:text-sm italic text-slate-500">
              {orderCompleteData.email
                ? t(
                    `A copy of your order summary has been saved for ${orderCompleteData.email}`,
                    `আপনার অর্ডারের বিবরণ (${orderCompleteData.email}) সংরক্ষণ করা হয়েছে`
                  )
                : t(
                    `A copy of your order summary has been saved for +88${orderCompleteData.phone}`,
                    `আপনার অর্ডারের বিবরণ (+88${orderCompleteData.phone}) সংরক্ষণ করা হয়েছে`
                  )}
            </p>
          </div>

          {/* Order Summary Header */}
          <section className="space-y-4">
            <h2 className="text-lg sm:text-xl font-semibold text-slate-900 pb-3 border-b border-slate-200">
              {t('Order Summary', 'অর্ডার সামারি')}
            </h2>

            {/* Two-Column Structured Key/Value Table */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12">
              {/* Left Column */}
              <div className="divide-y divide-slate-100">
                <div className="py-3.5 grid grid-cols-12 gap-3 text-xs sm:text-sm">
                  <span className="col-span-5 font-semibold text-slate-700">
                    {t('Order Code:', 'অর্ডার কোড:')}
                  </span>
                  <span className="col-span-7 text-slate-700 tabular-nums font-medium">
                    {orderCompleteData.orderNumber}
                  </span>
                </div>

                <div className="py-3.5 grid grid-cols-12 gap-3 text-xs sm:text-sm">
                  <span className="col-span-5 font-semibold text-slate-700">
                    {t('Name:', 'নাম:')}
                  </span>
                  <span className="col-span-7 text-slate-700">
                    {orderCompleteData.customerName}
                  </span>
                </div>

                <div className="py-3.5 grid grid-cols-12 gap-3 text-xs sm:text-sm">
                  <span className="col-span-5 font-semibold text-slate-700">
                    {t('Phone:', 'মোবাইল:')}
                  </span>
                  <span className="col-span-7 text-slate-700 tabular-nums">
                    +88{orderCompleteData.phone.replace(/^\+?88/, '')}
                  </span>
                </div>

                <div className="py-3.5 grid grid-cols-12 gap-3 text-xs sm:text-sm">
                  <span className="col-span-5 font-semibold text-slate-700">
                    {t('Email:', 'ইমেইল:')}
                  </span>
                  <span className="col-span-7 text-slate-700 break-all">
                    {orderCompleteData.email || '—'}
                  </span>
                </div>

                <div className="py-3.5 grid grid-cols-12 gap-3 text-xs sm:text-sm">
                  <span className="col-span-5 font-semibold text-slate-700">
                    {t('Shipping address:', 'ডেলিভারি ঠিকানা:')}
                  </span>
                  <div className="col-span-7 text-slate-700 leading-relaxed space-y-1">
                    <p>{orderCompleteData.address}</p>
                    {orderCompleteData.customerNote && (
                      <p className="text-xs text-slate-500">
                        {t('Note:', 'নোট:')} {orderCompleteData.customerNote}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column */}
              <div className="divide-y divide-slate-100 border-t md:border-t-0 border-slate-100">
                <div className="py-3.5 grid grid-cols-12 gap-3 text-xs sm:text-sm">
                  <span className="col-span-6 font-semibold text-slate-700">
                    {t('Order Date:', 'অর্ডারের তারিখ:')}
                  </span>
                  <span className="col-span-6 text-slate-700 tabular-nums">
                    {orderCompleteData.orderDateStr}
                  </span>
                </div>

                <div className="py-3.5 grid grid-cols-12 gap-3 text-xs sm:text-sm">
                  <span className="col-span-6 font-semibold text-slate-700">
                    {t('Order status:', 'অর্ডার স্ট্যাটাস:')}
                  </span>
                  <span className="col-span-6 text-slate-800 font-medium">
                    {t('Pending', 'পেন্ডিং')}
                  </span>
                </div>

                <div className="py-3.5 grid grid-cols-12 gap-3 text-xs sm:text-sm">
                  <span className="col-span-6 font-semibold text-slate-700">
                    {t('Total order amount:', 'মোট অর্ডার মূল্য:')}
                  </span>
                  <span className="col-span-6 text-slate-900 font-bold tabular-nums">
                    {formatPrice(orderCompleteData.total)}
                  </span>
                </div>

                <div className="py-3.5 grid grid-cols-12 gap-3 text-xs sm:text-sm">
                  <span className="col-span-6 font-semibold text-slate-700">
                    {t('Shipping:', 'ডেলিভারি:')}
                  </span>
                  <span className="col-span-6 text-slate-700 tabular-nums">
                    {orderCompleteData.isFreeDelivery
                      ? t('Free shipping', 'ফ্রি ডেলিভারি')
                      : `${t('Flat shipping rate', 'ফ্ল্যাট শিপিং রেট')} (${formatPrice(
                          orderCompleteData.deliveryFee
                        )})`}
                  </span>
                </div>

                <div className="py-3.5 grid grid-cols-12 gap-3 text-xs sm:text-sm">
                  <span className="col-span-6 font-semibold text-slate-700">
                    {t('Payment Method:', 'পেমেন্ট পদ্ধতি:')}
                  </span>
                  <span className="col-span-6 text-slate-700">
                    {t('Cash on delivery', 'ক্যাশ অন ডেলিভারি')}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Ordered Items Table */}
          <section className="mt-10 pt-6 border-t border-slate-200 space-y-4">
            <h3 className="text-sm sm:text-base font-semibold text-slate-900">
              {t('Ordered Items', 'অর্ডারকৃত পণ্যসমূহ')} ({orderCompleteData.items.length})
            </h3>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {orderCompleteData.items.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-4 p-3.5 sm:px-5 bg-white"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {item.image && (
                      <img
                        src={item.image}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                        {item.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {t('Qty:', 'পরিমাণ:')} {item.quantity}
                        {item.selectedColor ? ` · ${item.selectedColor}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs sm:text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                    {formatPrice(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            {orderCompleteData.discount > 0 && (
              <div className="flex justify-end text-xs sm:text-sm text-emerald-700 font-medium gap-4">
                <span>{t('Coupon Discount:', 'কুপন ছাড়:')}</span>
                <span className="tabular-nums">-{formatPrice(orderCompleteData.discount)}</span>
              </div>
            )}
          </section>

          {/* Action Buttons */}
          <div className="mt-10 pt-6 border-t border-slate-100 flex flex-wrap items-center justify-center gap-3 print:hidden">
            {onNavigate && (
              <button
                type="button"
                onClick={() => {
                  setIsBuyNowModalOpen(false);
                  onNavigate('orders');
                }}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs sm:text-sm font-bold transition-colors shadow-sm"
              >
                <Package className="w-4 h-4" />
                <span>{t('Track My Order Status', 'অর্ডারের স্ট্যাটাস দেখুন')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsBuyNowModalOpen(false)}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs sm:text-sm font-bold transition-colors"
            >
              <span>{t('Continue Shopping', 'আরও কেনাকাটা করুন')}</span>
            </button>

            {orderCompleteData.waUrl && (
              <a
                href={orderCompleteData.waUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl text-xs sm:text-sm font-semibold transition-colors"
              >
                <Phone className="w-4 h-4" />
                <span>{t('WhatsApp Helpline', 'হোয়াটসঅ্যাপ সাপোর্ট')}</span>
              </a>
            )}
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // FULL-SCREEN CHECKOUT PAGE (Replaces compact half-screen modal)
  // =========================================================================
  return (
    <div
      ref={overlayScrollRef}
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-50 text-slate-800 animate-in fade-in duration-200"
    >
      {/* Full-Width Sticky Checkout Header */}
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200 shadow-2xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setIsBuyNowModalOpen(false)}
            className="inline-flex items-center gap-2 px-3 py-2 -ml-2 rounded-xl text-xs sm:text-sm font-bold text-slate-700 hover:text-rose-600 hover:bg-slate-100 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('Back', 'পেছনে যান')}</span>
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {t('Order Checkout', 'অর্ডার চেকআউট')}
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                {settings?.websiteName || 'Offer Flow'} ·{' '}
                {t('Cash on Delivery', 'ক্যাশ অন ডেলিভারি')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsBuyNowModalOpen(false)}
            aria-label="Close checkout"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Full-Screen Checkout Form */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        <form
          onSubmit={handleDirectOrder}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
        >
          {/* Left Column: Customer & Delivery Details */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 space-y-5">
            <div className="pb-4 border-b border-slate-100">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {t('Shipping & Contact Details', 'ডেলিভারি ও যোগাযোগের তথ্য')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t(
                  'Fill in your address carefully so our courier reaches you on time.',
                  'সঠিক ঠিকানা দিন যাতে কুরিয়ার সময়মতো আপনার কাছে পণ্য পৌঁছে দিতে পারে।'
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {t('Your Full Name *', 'আপনার পুরো নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={t('e.g. Tanvir Hossain', 'যেমন: তানভীর হোসেন')}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {t('Mobile Number *', 'মোবাইল নম্বর *')}
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                    +880
                  </span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="017XXXXXXXX"
                    maxLength={11}
                    className="w-full pl-14 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {t('Email Address (Optional)', 'ইমেইল অ্যাড্রেস (অপশনাল)')}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('e.g. name@gmail.com', 'যেমন: name@gmail.com')}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {t('District *', 'জেলা *')}
                </label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full px-3.5 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                >
                  {BD_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {t('Area / Thana', 'এলাকা / থানা')}
                </label>
                <input
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder={t('e.g. Dhanmondi, GEC', 'যেমন: ধানমন্ডি, বাড্ডা')}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {t('Full Delivery Address *', 'সম্পূর্ণ ডেলিভারি ঠিকানা *')}
                </label>
                <textarea
                  required
                  rows={3}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t(
                    'House, Road, Block, Village, Landmark...',
                    'বাড়ি নং, রোড নং, গ্রাম/এলাকা, ল্যান্ডমার্ক...'
                  )}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <MessageSquareText className="w-3.5 h-3.5 text-rose-500" />
                  <span>
                    {t('Order Note / Instructions (Optional)', 'অর্ডার নোট / বিশেষ নির্দেশনা (অপশনাল)')}
                  </span>
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  placeholder={t(
                    'Any color/size note, delivery instructions, or special message...',
                    'রঙ/সাইজ বা ডেলিভারির সময় সম্পর্কে কোনো নোট থাকলে লিখুন...'
                  )}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
            </div>
          </div>

          {/* Right Column: Ordered Products, Coupon, Pricing Summary & Place Order CTA */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 bg-white rounded-2xl border border-slate-200 p-5 sm:p-7 space-y-5">
            <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {t('Your Order', 'আপনার অর্ডার')}
              </h2>
              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                {totalQty} {t('items', 'টি পণ্য')}
              </span>
            </div>

            {/* Items List & Color Selectors */}
            <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
              {orderItems.map((it, idx) => {
                const productColors =
                  it.product.colors && it.product.colors.length > 0 ? it.product.colors : [];
                const activeColor = itemColors[idx] ?? it.selectedColor ?? '';
                const quickOptions =
                  productColors.length > 0 ? productColors : ['Black', 'White', 'Blue', 'Red'];

                return (
                  <div
                    key={`${it.product.id}-${idx}`}
                    className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70 space-y-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={it.product.images[0]}
                        alt={it.product.name}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-1">
                          {it.product.name}
                        </h4>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-sm font-extrabold text-rose-600 tabular-nums">
                            {formatPrice(it.product.discountPrice)}
                          </span>
                          {it.product.price > it.product.discountPrice && (
                            <span className="text-xs text-slate-400 line-through tabular-nums">
                              {formatPrice(it.product.price)}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500">
                          SKU: {it.product.sku} · Qty: {it.quantity}
                          {activeColor ? ` · ${activeColor}` : ''}
                        </span>
                      </div>

                      {isSingleBuyNow && (
                        <div className="flex items-center border border-slate-200 rounded-xl bg-white p-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleQuantityChange(-1)}
                            disabled={singleQuantity <= 1}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center text-xs font-bold text-slate-900 tabular-nums">
                            {singleQuantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQuantityChange(1)}
                            disabled={singleQuantity >= it.product.stock}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Color Selection Row */}
                    <div className="pt-2.5 border-t border-slate-200/70 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-slate-700 inline-flex items-center gap-1">
                          <Palette className="w-3 h-3 text-rose-500" />
                          <span>
                            {productColors.length > 0
                              ? t('Select Color:', 'রঙ নির্বাচন করুন:')
                              : t('Color (Optional):', 'রঙ (অপশনাল):')}
                          </span>
                        </span>
                        {activeColor && (
                          <span className="font-bold text-rose-600">
                            {parseColorOption(activeColor).displayLabel}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {quickOptions.map((c) => {
                          const isSelected = activeColor.toLowerCase() === c.toLowerCase();
                          const parsed = parseColorOption(c);
                          return (
                            <button
                              key={c}
                              type="button"
                              onClick={() =>
                                setItemColors((prev) => ({
                                  ...prev,
                                  [idx]: isSelected && productColors.length === 0 ? '' : c,
                                }))
                              }
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                                isSelected
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-rose-400'
                              }`}
                            >
                              {parsed.hex && (
                                <svg className="w-3 h-3 shrink-0" viewBox="0 0 16 16" aria-hidden="true">
                                  <circle
                                    cx="8"
                                    cy="8"
                                    r="7"
                                    fill={parsed.hex}
                                    stroke={isSelected ? '#ffffff' : '#cbd5e1'}
                                    strokeWidth="1.2"
                                  />
                                </svg>
                              )}
                              <span>{parsed.displayLabel}</span>
                            </button>
                          );
                        })}

                        {productColors.length === 0 && (
                          <input
                            type="text"
                            value={activeColor}
                            onChange={(e) =>
                              setItemColors((prev) => ({ ...prev, [idx]: e.target.value }))
                            }
                            placeholder={t('Custom color...', 'নিজে রঙ লিখুন...')}
                            className="flex-1 min-w-[100px] px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-[11px] text-slate-800 focus:outline-hidden focus:border-rose-500"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Coupon Code Box */}
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70 space-y-2">
              <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-rose-500" />
                <span>{t('Have a Coupon Code?', 'কুপন কোড আছে? (অপশনাল)')}</span>
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleApplyCoupon();
                      }
                    }}
                    placeholder={t(
                      'Enter coupon (e.g. OFFERFLOW10)',
                      'কুপন কোড লিখুন (যেমন: OFFERFLOW10)'
                    )}
                    className="w-full pl-3 pr-8 py-2.5 bg-white border border-slate-200 rounded-xl text-xs uppercase text-slate-800 focus:outline-hidden focus:border-rose-500"
                  />
                  {(couponInput || appliedCouponCode) && (
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      title={t('Cancel Coupon', 'কুপন বাতিল করুন')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {appliedCouponCode && couponInput.trim().toUpperCase() === appliedCouponCode ? (
                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    className="px-3.5 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition-colors shrink-0"
                  >
                    {t('Cancel', 'বাতিল')}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      disabled={validatingCoupon || !couponInput.trim()}
                      className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold disabled:opacity-50 shrink-0"
                    >
                      {validatingCoupon ? '...' : t('Apply', 'প্রয়োগ')}
                    </button>
                    {appliedCouponCode && (
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="px-3 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition-colors shrink-0"
                      >
                        {t('Cancel', 'বাতিল')}
                      </button>
                    )}
                  </>
                )}
              </div>
              {couponMessage && (
                <div
                  className={`text-[11px] font-medium flex items-center gap-1.5 ${
                    couponMessage.isError ? 'text-red-600' : 'text-emerald-600'
                  }`}
                >
                  {couponMessage.isError ? (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{couponMessage.text}</span>
                </div>
              )}
            </div>

            {/* Pricing Breakdown */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/70 space-y-2 text-xs sm:text-sm">
              <div className="flex justify-between text-slate-600">
                <span>
                  {t('Subtotal', 'সাবটোটাল')} ({totalQty} {t('items', 'টি পণ্য')}):
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatPrice(subtotal)}
                </span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between items-center text-emerald-600 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <span>
                      {t('Coupon Discount', 'কুপন ডিসকাউন্ট')}{' '}
                      {appliedCouponCode ? `(${appliedCouponCode})` : ''}:
                    </span>
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-600 hover:bg-rose-100 text-[10px] font-bold transition-colors"
                    >
                      <X className="w-2.5 h-2.5" />
                      <span>{t('Cancel', 'বাতিল')}</span>
                    </button>
                  </span>
                  <span className="tabular-nums">-{formatPrice(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span className="flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    {t('Delivery Fee', 'ডেলিভারি চার্জ')} ({district}):
                  </span>
                </span>
                {isFreeDelivery ? (
                  <span className="font-bold text-emerald-600">{t('FREE', 'ফ্রি')}</span>
                ) : (
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatPrice(finalDeliveryCharge)}
                  </span>
                )}
              </div>
              <div className="pt-2.5 border-t border-slate-200 flex justify-between items-baseline font-bold text-slate-900">
                <span>{t('Total Payable (COD):', 'মোট প্রদেয় (ক্যাশ অন ডেলিভারি):')}</span>
                <span className="text-lg sm:text-xl text-rose-600 font-extrabold tabular-nums">
                  {formatPrice(grandTotal)}
                </span>
              </div>
            </div>

            {/* Primary Order Button */}
            <button
              type="submit"
              disabled={loading}
              className="flex items-center justify-center gap-2 w-full py-4 bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white rounded-xl text-sm sm:text-base font-extrabold shadow-lg shadow-rose-600/20 transition-all disabled:opacity-50"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>
                {loading
                  ? t('Placing Order...', 'অর্ডার প্রক্রিয়াধীন...')
                  : t('Confirm Order (Cash on Delivery)', 'অর্ডার কনফার্ম করুন (ক্যাশ অন ডেলিভারি)')}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-center gap-2 text-xs text-slate-500 text-center">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {t(
                  'Cash on Delivery · Inspect parcel before payment',
                  'ক্যাশ অন ডেলিভারি · পণ্য দেখে মূল্য পরিশোধ'
                )}
              </span>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
};
