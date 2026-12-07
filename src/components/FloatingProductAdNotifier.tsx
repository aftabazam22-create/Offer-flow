import React, { useState, useEffect, useMemo } from 'react';
import { X, Bell, Sparkles, ArrowRight, Video, Volume2, VolumeX } from 'lucide-react';
import { Advertisement, Product } from '../types.js';
import { useStore } from '../context/StoreContext.js';
import { parseVideoSource } from '../utils/videoUtils.js';

interface FloatingProductAdNotifierProps {
  currentView: string;
  onSelectProduct: (product: Product) => void;
}

type AdPopupMode = 'edge' | 'notification';

export const FloatingProductAdNotifier: React.FC<FloatingProductAdNotifierProps> = ({
  currentView,
  onSelectProduct,
}) => {
  const {
    ads,
    products,
    settings,
    formatPrice,
    t,
    isBuyNowModalOpen,
    isCartOpen,
  } = useStore();

  const activeFeedEntries = useMemo(() => {
    const productMap = new Map<string, Product>();
    products.forEach((p) => {
      if (p.status !== 'inactive') {
        productMap.set(p.id, p);
      }
    });

    const result: { ad: Advertisement; product: Product }[] = [];
    ads.forEach((ad) => {
      if (
        !ad.isActive ||
        (ad.placement !== 'product_feed' && ad.placement !== 'product_page')
      ) {
        return;
      }
      const linked = ad.productId ? productMap.get(ad.productId) : undefined;
      if (linked) {
        result.push({ ad, product: linked });
      }
    });
    return result;
  }, [ads, products]);

  const [visible, setVisible] = useState(false);
  const [adIndex, setAdIndex] = useState(0);
  const [mode, setMode] = useState<AdPopupMode>('edge');
  const [isPausedByHover, setIsPausedByHover] = useState(false);
  const [edgeMuted, setEdgeMuted] = useState(true);

  const isSuppressedView =
    currentView === 'admin' || isBuyNowModalOpen || isCartOpen;

  // Initial appearance quickly after storefront loads, then periodic edge <-> notification cycle
  useEffect(() => {
    if (isSuppressedView || activeFeedEntries.length === 0) {
      setVisible(false);
      return;
    }

    if (visible) return;

    const delay = adIndex === 0 ? 3000 : 14000;
    const showTimer = window.setTimeout(() => {
      setVisible(true);
    }, delay);

    return () => window.clearTimeout(showTimer);
  }, [isSuppressedView, activeFeedEntries.length, visible, adIndex]);

  // Auto-hide after 12s unless hovered, then advance to next ad & alternate edge / notification
  useEffect(() => {
    if (!visible || isPausedByHover || isSuppressedView) return;

    const hideTimer = window.setTimeout(() => {
      setVisible(false);
      setAdIndex((prev) => prev + 1);
      setMode((prev) => (prev === 'edge' ? 'notification' : 'edge'));
    }, 12000);

    return () => window.clearTimeout(hideTimer);
  }, [visible, isPausedByHover, isSuppressedView]);

  if (!visible || isSuppressedView || activeFeedEntries.length === 0) {
    return null;
  }

  const current = activeFeedEntries[adIndex % activeFeedEntries.length];
  if (!current) return null;

  const { ad, product } = current;
  const posterImage = ad.image || product.images?.[0] || '';
  const videoSrc = parseVideoSource(ad.videoUrl || product.videoUrl);
  const headline = ad.title || product.name;
  const subtitle = ad.subtitle || product.shortDescription || product.category;

  const handleOpenProduct = () => {
    setVisible(false);
    setAdIndex((prev) => prev + 1);
    setMode((prev) => (prev === 'edge' ? 'notification' : 'edge'));
    onSelectProduct(product);
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    setVisible(false);
    setAdIndex((prev) => prev + 1);
    setMode((prev) => (prev === 'edge' ? 'notification' : 'edge'));
  };

  // =========================================================================
  // MODE 1: WEBSITE NOTIFICATION BANNER (top-right alert style)
  // =========================================================================
  if (mode === 'notification') {
    return (
      <div
        role="region"
        aria-label="Product Notification Ad"
        onMouseEnter={() => setIsPausedByHover(true)}
        onMouseLeave={() => setIsPausedByHover(false)}
        onClick={handleOpenProduct}
        className="fixed top-20 sm:top-24 right-3 sm:right-5 z-40 w-[calc(100vw-24px)] max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden cursor-pointer animate-in slide-in-from-right fade-in duration-300"
      >
        <div className="px-3.5 py-2 bg-slate-900 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Bell className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span className="text-[11px] font-bold truncate">
              {settings?.websiteName || 'Offer Flow'} · {t('Product Alert', 'নতুন অফার')}
            </span>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss notification"
            className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-3 flex items-center gap-3">
          <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
            {videoSrc?.type === 'video' ? (
              <video
                src={videoSrc.src}
                poster={posterImage}
                autoPlay
                muted
                loop
                playsInline
                className="w-full h-full object-cover"
              />
            ) : (
              posterImage && (
                <img
                  src={posterImage}
                  alt={headline}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              )
            )}
            {videoSrc && (
              <span className="absolute bottom-1 right-1 bg-rose-600 text-white p-0.5 rounded-md">
                <Video className="w-2.5 h-2.5" />
              </span>
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-1">
            <h4 className="text-xs font-extrabold text-slate-900 line-clamp-1">{headline}</h4>
            {subtitle && (
              <p className="text-[11px] text-slate-500 line-clamp-1">{subtitle}</p>
            )}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="flex items-baseline gap-1.5">
                <span className="text-xs font-black text-rose-600 tabular-nums">
                  {formatPrice(product.discountPrice)}
                </span>
                {product.price > product.discountPrice && (
                  <span className="text-[10px] text-slate-400 line-through tabular-nums">
                    {formatPrice(product.price)}
                  </span>
                )}
              </div>

              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold shrink-0">
                <span>{ad.buttonText || t('View', 'দেখুন')}</span>
                <ArrowRight className="w-3 h-3" />
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // MODE 2: SCREEN-EDGE FLOATING PRODUCT AD CARD (bottom-left slide-in)
  // =========================================================================
  return (
    <div
      role="region"
      aria-label="Featured Product Ad"
      onMouseEnter={() => setIsPausedByHover(true)}
      onMouseLeave={() => setIsPausedByHover(false)}
      onClick={handleOpenProduct}
      className="fixed bottom-4 left-0 sm:left-4 z-40 w-[290px] sm:w-[320px] bg-white rounded-r-2xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden cursor-pointer animate-in slide-in-from-left fade-in duration-300"
    >
      <div className="relative aspect-[16/9] bg-slate-900 overflow-hidden">
        {videoSrc?.type === 'video' ? (
          <video
            src={videoSrc.src}
            poster={posterImage}
            autoPlay
            muted={edgeMuted}
            loop
            playsInline
            preload="metadata"
            className="w-full h-full object-cover"
          />
        ) : (
          posterImage && (
            <img
              src={posterImage}
              alt={headline}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          )
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

        <div className="absolute top-2 left-2.5 right-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-bold">
              <Sparkles className="w-2.5 h-2.5" />
              <span>
                {product.discountPercentage > 0
                  ? `${product.discountPercentage}% OFF`
                  : t('Featured Ad', 'বিশেষ অফার')}
              </span>
            </span>
            {videoSrc && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-bold border border-white/15">
                <Video className="w-2.5 h-2.5 text-rose-400" />
                <span>{t('Video', 'ভিডিও')}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {videoSrc?.type === 'video' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setEdgeMuted((m) => !m);
                }}
                aria-label={edgeMuted ? 'Unmute video' : 'Mute video'}
                className="w-6 h-6 rounded-full bg-black/60 hover:bg-rose-600 text-white flex items-center justify-center transition-colors"
              >
                {edgeMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
              </button>
            )}
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Close ad"
              className="w-6 h-6 rounded-full bg-black/60 hover:bg-black text-white flex items-center justify-center transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="absolute bottom-2 left-3 right-3 text-white">
          <h4 className="text-xs sm:text-sm font-extrabold line-clamp-1 drop-shadow-xs">
            {headline}
          </h4>
        </div>
      </div>

      <div className="p-3 flex items-center justify-between gap-2 bg-white">
        <div className="min-w-0">
          <p className="text-[11px] text-slate-500 truncate">{product.category}</p>
          <div className="flex items-baseline gap-1.5">
            <span className="text-sm font-black text-rose-600 tabular-nums">
              {formatPrice(product.discountPrice)}
            </span>
            {product.price > product.discountPrice && (
              <span className="text-[11px] text-slate-400 line-through tabular-nums">
                {formatPrice(product.price)}
              </span>
            )}
          </div>
        </div>

        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-rose-600 text-white text-[11px] font-bold transition-colors shrink-0">
          <span>{ad.buttonText || t('Tap to Buy', 'কিনুন')}</span>
          <ArrowRight className="w-3 h-3" />
        </span>
      </div>
    </div>
  );
};
