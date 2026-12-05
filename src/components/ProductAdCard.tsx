import React, { useState } from 'react';
import {
  Sparkles,
  Play,
  Volume2,
  VolumeX,
  ArrowRight,
  ExternalLink,
  Video,
  ShoppingBag,
} from 'lucide-react';
import { Advertisement, Product } from '../types.js';
import { useStore } from '../context/StoreContext.js';
import { parseVideoSource } from '../utils/videoUtils.js';
import { VideoPlayer } from './VideoPlayer.js';

interface ProductAdCardProps {
  ad: Advertisement;
  products: Product[];
  onSelectProduct: (product: Product) => void;
  onNavigate?: (view: string, param?: string) => void;
}

export const ProductAdCard: React.FC<ProductAdCardProps> = ({
  ad,
  products,
  onSelectProduct,
  onNavigate,
}) => {
  const { formatPrice, t } = useStore();
  const [isMuted, setIsMuted] = useState(true);
  const [isPlayingEmbed, setIsPlayingEmbed] = useState(false);

  const linkedProduct = ad.productId
    ? products.find((p) => p.id === ad.productId)
    : undefined;

  const effectiveVideoUrl = (ad.videoUrl || linkedProduct?.videoUrl || '').trim();
  const parsedVideo = parseVideoSource(effectiveVideoUrl);
  const displayImage = ad.image || linkedProduct?.images?.[0] || '';

  const handleCardClick = () => {
    if (linkedProduct) {
      onSelectProduct(linkedProduct);
      return;
    }
    if (ad.targetUrl) {
      if (ad.targetUrl.startsWith('http://') || ad.targetUrl.startsWith('https://')) {
        window.location.href = ad.targetUrl;
        return;
      }
      if (onNavigate) {
        if (ad.targetUrl.startsWith('/shop')) {
          const q = ad.targetUrl.includes('?') ? ad.targetUrl.split('?')[1] : undefined;
          onNavigate('shop', q);
          return;
        }
        onNavigate('shop');
      }
    }
  };

  return (
    <div
      onClick={handleCardClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleCardClick();
        }
      }}
      className="col-span-full group cursor-pointer relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-slate-900 via-[#151828] to-rose-950 text-white border border-rose-500/25 shadow-md hover:shadow-xl hover:border-rose-400/50 transition-all duration-300"
    >
      <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
        {/* Media Column (Video or Product Poster) */}
        <div
          className="md:col-span-5 relative bg-black aspect-video md:aspect-auto md:min-h-[210px] overflow-hidden"
          onClick={(e) => {
            if (parsedVideo && (parsedVideo.type === 'video' || isPlayingEmbed)) {
              e.stopPropagation();
            }
          }}
        >
          {parsedVideo?.type === 'video' ? (
            <>
              <VideoPlayer
                source={parsedVideo}
                title={ad.title}
                poster={displayImage || undefined}
                autoPlay
                muted={isMuted}
                loop
                objectFit="cover"
                compact
              />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMuted((m) => !m);
                }}
                className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center backdrop-blur-sm border border-white/20"
                aria-label={isMuted ? 'Unmute video' : 'Mute video'}
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </>
          ) : parsedVideo?.type === 'iframe' && isPlayingEmbed ? (
            <div className="w-full h-full min-h-[200px]">
              <VideoPlayer
                source={parsedVideo}
                title={ad.title}
                poster={displayImage || undefined}
                autoPlay
              />
            </div>
          ) : (
            <div className="relative w-full h-full">
              {displayImage ? (
                <img
                  src={displayImage}
                  alt={ad.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-400">
                  <ShoppingBag className="w-10 h-10" />
                </div>
              )}

              {parsedVideo && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (parsedVideo.type === 'iframe') {
                      setIsPlayingEmbed(true);
                    } else {
                      window.location.href = parsedVideo.src;
                    }
                  }}
                  className="absolute inset-0 flex flex-col items-center justify-center bg-black/35 hover:bg-black/45 transition-colors"
                >
                  <span className="w-12 h-12 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-900/50 transition-transform group-hover:scale-110">
                    {parsedVideo.type === 'iframe' ? (
                      <Play className="w-5 h-5 fill-white ml-0.5" />
                    ) : (
                      <ExternalLink className="w-5 h-5" />
                    )}
                  </span>
                  <span className="mt-2 px-2.5 py-0.5 rounded-full bg-black/70 text-[10px] font-bold text-white border border-white/20">
                    {t('Watch Product Video', 'ভিডিও দেখুন')}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Top Left Ad Tag */}
          <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 pointer-events-none">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black uppercase tracking-wider shadow-sm">
              <Sparkles className="w-2.5 h-2.5" />
              <span>{t('Sponsored Ad', 'বিজ্ঞাপন')}</span>
            </span>
            {parsedVideo && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-bold backdrop-blur-sm border border-white/15">
                <Video className="w-2.5 h-2.5 text-rose-400" />
                <span>{t('Video', 'ভিডিও')}</span>
              </span>
            )}
          </div>
        </div>

        {/* Content & Linked Product Details */}
        <div className="md:col-span-7 p-4 sm:p-6 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            {linkedProduct && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-rose-300 font-bold uppercase tracking-wider">
                <span>{linkedProduct.category}</span>
                {linkedProduct.discountPercentage > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-black">
                    -{linkedProduct.discountPercentage}% OFF
                  </span>
                )}
              </div>
            )}

            <h3 className="text-base sm:text-xl font-black text-white leading-snug group-hover:text-rose-300 transition-colors">
              {ad.title}
            </h3>

            {ad.subtitle && (
              <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                {ad.subtitle}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
            {linkedProduct ? (
              <div className="flex items-baseline gap-2.5">
                <span className="text-lg sm:text-2xl font-black text-white">
                  {formatPrice(linkedProduct.discountPrice)}
                </span>
                {linkedProduct.price > linkedProduct.discountPrice && (
                  <span className="text-xs text-slate-400 line-through">
                    {formatPrice(linkedProduct.price)}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-xs text-slate-300 font-semibold">
                {t('Featured Offer', 'বিশেষ অফার')}
              </span>
            )}

            <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-slate-950 group-hover:bg-rose-600 group-hover:text-white text-xs font-extrabold shadow-sm transition-colors">
              <span>{ad.buttonText || t('View Product', 'পণ্যটি দেখুন')}</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
