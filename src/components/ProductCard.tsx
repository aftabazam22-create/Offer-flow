import React from 'react';
import { Heart, Star, ShoppingCart, Zap, Play } from 'lucide-react';
import { Product } from '../types.js';
import { useStore } from '../context/StoreContext.js';
import { parseVideoSource } from '../utils/videoUtils.js';

interface ProductCardProps {
  product: Product;
  onSelectProduct: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onSelectProduct }) => {
  const {
    addToCart,
    openBuyNow,
    toggleWishlist,
    isInWishlist,
    formatPrice,
    t,
  } = useStore();

  const isFavorite = isInWishlist(product.id);
  const inStock = product.stock > 0;
  const hasVideo = Boolean(parseVideoSource(product.videoUrl));

  return (
    <div className="group relative bg-white rounded-2xl border border-slate-100 shadow-xs hover:shadow-xl hover:border-slate-200 transition-all duration-300 flex flex-col overflow-hidden">
      
      {/* Top Badges & Wishlist */}
      <div className="relative aspect-square w-full bg-slate-50 overflow-hidden cursor-pointer" onClick={() => onSelectProduct(product)}>
        {/* Discount Badge */}
        {product.discountPercentage > 0 && (
          <div className="absolute top-2.5 left-2.5 z-10 bg-rose-600 text-white text-[11px] font-extrabold px-2 py-0.5 rounded-md shadow-xs tracking-tight">
            -{product.discountPercentage}%
          </div>
        )}

        {/* Wishlist Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
          className={`absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-all border ${
            isFavorite
              ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
              : 'bg-white/95 text-rose-500 border-slate-200/80 hover:bg-rose-50 hover:text-rose-600 shadow-xs'
          }`}
          title={isFavorite ? t('Remove from wishlist', 'উইশলিস্ট থেকে সরান') : t('Add to wishlist', 'উইশলিস্টে যোগ করুন')}
        >
          <Heart className={`w-4 h-4 ${isFavorite ? 'fill-white' : ''}`} />
        </button>

        {/* Product Image with smooth hover scale */}
        <img
          src={product.images[0] || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=85'}
          alt={product.name}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />

        {/* Stock & Video Badges */}
        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5">
          {inStock ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/60 px-2 py-0.5 rounded-full backdrop-blur-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              {t('In Stock', 'স্টক আছে')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-red-50 text-red-700 border border-red-200/60 px-2 py-0.5 rounded-full backdrop-blur-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
              {t('Stock Out', 'স্টক শেষ')}
            </span>
          )}

          {hasVideo && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-slate-900/85 text-white px-2 py-0.5 rounded-full backdrop-blur-xs border border-white/15">
              <Play className="w-2.5 h-2.5 fill-rose-500 text-rose-500" />
              <span>{t('Video', 'ভিডিও')}</span>
            </span>
          )}
        </div>
      </div>

      {/* Product Content Details */}
      <div className="p-2.5 sm:p-3.5 flex flex-col flex-1">
        {/* Brand & Category */}
        <div className="text-[10px] font-medium text-slate-400 truncate mb-0.5">
          <span>{product.brand}</span>
          <span className="mx-1">•</span>
          <span>{product.category}</span>
        </div>

        {/* Product Title */}
        <h3
          onClick={() => onSelectProduct(product)}
          className="text-[11px] sm:text-xs font-bold text-slate-800 line-clamp-2 hover:text-rose-600 transition-colors cursor-pointer min-h-[30px] leading-snug"
          title={product.name}
        >
          {product.name}
        </h3>

        {/* Rating */}
        <div className="flex items-center gap-1 mt-1 mb-1.5 text-[11px]">
          <div className="flex items-center text-amber-500">
            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
            <span className="font-bold ml-1 text-slate-800 text-[10px]">{product.rating}</span>
          </div>
          <span className="text-slate-400 text-[10px]">({product.reviewCount})</span>
        </div>

        {/* Pricing */}
        <div className="flex items-baseline gap-1.5 mt-auto mb-2">
          <span className="text-sm sm:text-base font-extrabold text-rose-600">
            {formatPrice(product.discountPrice)}
          </span>
          {product.price > product.discountPrice && (
            <span className="text-[10px] sm:text-xs font-medium text-slate-400 line-through">
              {formatPrice(product.price)}
            </span>
          )}
        </div>

        {/* Action Buttons: Cart & Buy Now */}
        <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-slate-100">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              addToCart(product, 1);
            }}
            disabled={!inStock}
            className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-[11px] font-bold border border-slate-200 text-slate-700 hover:border-rose-500 hover:text-rose-600 hover:bg-rose-50/50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <ShoppingCart className="w-3 h-3 shrink-0" />
            <span className="truncate">{t('Cart', 'কার্ট')}</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openBuyNow(product, 1);
            }}
            disabled={!inStock}
            className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-[11px] font-bold bg-rose-600 text-white hover:bg-rose-700 active:scale-95 shadow-xs hover:shadow-md hover:shadow-rose-600/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <Zap className="w-3 h-3 fill-white shrink-0" />
            <span className="truncate">{t('Order', 'অর্ডার')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
