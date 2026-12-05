import React, { useState, useRef } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Megaphone,
  Upload,
  Loader2,
  AlertCircle,
  X,
  Search,
  Video,
  CheckCircle2,
  Package,
} from 'lucide-react';
import { Advertisement, Product } from '../../types.js';
import { api } from '../../services/api.js';
import { useStore } from '../../context/StoreContext.js';
import { compressImageFile } from '../../utils/imageUtils.js';
import { parseVideoSource, prepareVideoFile } from '../../utils/videoUtils.js';
import { VideoPlayer } from '../VideoPlayer.js';

export const AdminProductAds: React.FC = () => {
  const { ads, products, formatPrice, showToast } = useStore();

  const productAds = ads.filter(
    (a) => a.placement === 'product_feed' || a.placement === 'product_page'
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAd, setEditingAd] = useState<Advertisement | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Advertisement | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoStage, setVideoStage] = useState('');
  const [videoError, setVideoError] = useState('');
  const [productSearch, setProductSearch] = useState('');

  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    productId: '',
    title: '',
    subtitle: '',
    image: '',
    videoUrl: '',
    buttonText: 'View Product',
    targetUrl: '/shop',
    isActive: true,
  });

  const selectedProduct = products.find((p) => p.id === form.productId);

  const filteredProducts = products.filter((p) => {
    if (p.status === 'inactive') return false;
    if (!productSearch.trim()) return true;
    const q = productSearch.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q)
    );
  });

  const handleOpenAdd = () => {
    const firstProd = products.find((p) => p.status !== 'inactive') || products[0];
    setEditingAd(null);
    setProductSearch('');
    setVideoError('');
    setForm({
      productId: firstProd?.id || '',
      title: firstProd ? firstProd.name : '',
      subtitle: firstProd
        ? firstProd.shortDescription || firstProd.description?.slice(0, 140) || ''
        : '',
      image: firstProd?.images?.[0] || '',
      videoUrl: firstProd?.videoUrl || '',
      buttonText: 'View Product',
      targetUrl: '/shop',
      isActive: true,
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (ad: Advertisement) => {
    setEditingAd(ad);
    setProductSearch('');
    setVideoError('');
    setForm({
      productId: ad.productId || '',
      title: ad.title,
      subtitle: ad.subtitle || '',
      image: ad.image || '',
      videoUrl: ad.videoUrl || '',
      buttonText: ad.buttonText || 'View Product',
      targetUrl: ad.targetUrl || '/shop',
      isActive: ad.isActive,
    });
    setIsModalOpen(true);
  };

  const handleSelectProduct = (prod: Product) => {
    setForm((prev) => ({
      ...prev,
      productId: prod.id,
      title: prod.name,
      subtitle: prod.shortDescription || prod.description?.slice(0, 140) || prev.subtitle,
      image: prod.images?.[0] || prev.image,
      videoUrl: prod.videoUrl || prev.videoUrl,
    }));
  };

  const handlePosterFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const dataUrl = await compressImageFile(file, 720, 0.76, 180000);
      setForm((prev) => ({ ...prev, image: dataUrl }));
      showToast('Ad poster image attached');
    } catch {
      showToast('Failed to process image');
    } finally {
      setUploadingImage(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleVideoFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVideo(true);
    setVideoError('');
    setVideoProgress(5);
    setVideoStage('Preparing video...');
    try {
      const result = await prepareVideoFile(file, (pct, stage) => {
        setVideoProgress(pct);
        setVideoStage(stage);
      });
      setForm((prev) => ({ ...prev, videoUrl: result.dataUrl }));
      showToast(
        result.wasCompressed
          ? `Video compressed (${result.sizeKB} KB) & attached!`
          : `Product video attached (${result.sizeKB} KB)!`
      );
    } catch (err: any) {
      const msg = err?.message || 'Could not attach video file';
      setVideoError(msg);
      showToast(msg);
    } finally {
      setUploadingVideo(false);
      setVideoProgress(0);
      setVideoStage('');
      if (e.target) e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.productId) {
      showToast('Please select a product from your catalog');
      return;
    }
    const finalTitle = form.title.trim() || selectedProduct?.name || 'Featured Product';
    const finalImage = form.image.trim() || selectedProduct?.images?.[0] || '';
    if (!finalImage) {
      showToast('Please add an image or pick a product with a photo');
      return;
    }

    // Keep combined document safely within Firestore 1MB limit
    if (finalImage.length + form.videoUrl.length > 930000) {
      showToast('Image + video clip size is too large. Please use a Video URL instead of uploading a video file.');
      return;
    }

    setSaving(true);
    try {
      const payload: Partial<Advertisement> = {
        productId: form.productId,
        title: finalTitle,
        subtitle: form.subtitle.trim(),
        image: finalImage,
        videoUrl: form.videoUrl.trim(),
        buttonText: form.buttonText.trim() || 'View Product',
        targetUrl: '/shop',
        placement: 'product_feed',
        showOnHomepage: true,
        isActive: form.isActive,
      };

      if (editingAd) {
        await api.updateAdvertisement(editingAd.id, payload);
        showToast('Product Ad updated!');
      } else {
        await api.createAdvertisement(payload);
        showToast('Product Ad published live across your storefront!');
      }
      setIsModalOpen(false);
      setEditingAd(null);
    } catch {
      showToast('Failed to save Product Ad');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (ad: Advertisement) => {
    setTogglingId(ad.id);
    try {
      await api.updateAdvertisement(ad.id, { isActive: !ad.isActive });
      showToast(ad.isActive ? 'Product Ad paused' : 'Product Ad activated');
    } catch {
      showToast('Failed to update Ad status');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteAdvertisement(deleteTarget.id);
      setDeleteTarget(null);
      showToast('Product Ad deleted permanently');
    } catch {
      showToast('Failed to delete Product Ad');
    } finally {
      setDeleting(false);
    }
  };

  const previewParsedVideo = parseVideoSource(form.videoUrl);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
            <Megaphone className="w-6 h-6 text-rose-600" />
            <span>In-Feed Product Ads</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Show sponsored product cards &amp; videos automatically between products while shoppers browse. Tapping an ad opens that product.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="flex items-center gap-2 px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl text-xs font-bold shadow-md shadow-rose-600/20 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Product Ad</span>
        </button>
      </div>

      {/* Product Ads List */}
      {productAds.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 border border-slate-100 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <Megaphone className="w-7 h-7" />
          </div>
          <h2 className="text-sm font-bold text-slate-900">No Product Ads created yet</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Select any product from your store, optionally attach a product video, and it will appear naturally between products on Home &amp; Shop pages.
          </p>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>Create First Product Ad</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {productAds.map((ad) => {
            const linked = ad.productId
              ? products.find((p) => p.id === ad.productId)
              : undefined;
            const hasVideo = Boolean((ad.videoUrl || linked?.videoUrl || '').trim());

            return (
              <div
                key={ad.id}
                className="bg-white rounded-3xl border border-slate-100 shadow-xs overflow-hidden flex flex-col justify-between"
              >
                <div className="p-4 flex gap-3.5 items-start">
                  <div className="relative w-24 h-24 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                    <img
                      src={ad.image || linked?.images?.[0]}
                      alt={ad.title}
                      className="w-full h-full object-cover"
                    />
                    {hasVideo && (
                      <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[9px] font-black flex items-center gap-0.5">
                        <Video className="w-2.5 h-2.5" />
                        <span>Video</span>
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-black uppercase">
                        In-Feed Ad
                      </span>
                      <button
                        type="button"
                        disabled={togglingId === ad.id}
                        onClick={() => handleToggleActive(ad)}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-colors ${
                          ad.isActive
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {togglingId === ad.id ? '...' : ad.isActive ? 'Active' : 'Paused'}
                      </button>
                    </div>

                    <h3 className="text-sm font-extrabold text-slate-900 line-clamp-1">
                      {ad.title}
                    </h3>

                    {linked ? (
                      <p className="text-[11px] text-slate-600 flex items-center gap-1 truncate">
                        <Package className="w-3 h-3 text-rose-500 shrink-0" />
                        <span className="truncate">
                          Links to: <strong>{linked.name}</strong> ({formatPrice(linked.discountPrice)})
                        </span>
                      </p>
                    ) : (
                      <p className="text-[11px] text-amber-600 font-semibold">
                        Linked product not found — edit to select a product
                      </p>
                    )}

                    {ad.subtitle && (
                      <p className="text-[11px] text-slate-400 line-clamp-2">{ad.subtitle}</p>
                    )}
                  </div>
                </div>

                <div className="px-4 py-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[11px] text-slate-500">
                    CTA: <strong>{ad.buttonText || 'View Product'}</strong>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(ad)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:text-rose-600 font-semibold text-[11px]"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(ad)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-red-600 hover:bg-red-50 font-semibold text-[11px]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-2xl text-center">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Delete Product Ad?</h3>
            <p className="text-xs text-slate-500">
              “{deleteTarget.title}” will be removed from product feeds.
            </p>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="py-2 px-3 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="py-2 px-3 bg-red-600 text-white rounded-xl text-xs font-bold hover:bg-red-700 flex items-center justify-center gap-1.5"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{deleting ? 'Deleting...' : 'Yes, Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Product Ad Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-100 my-6">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                {editingAd ? 'Edit Product Ad' : 'Create In-Feed Product Ad'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  setEditingAd(null);
                }}
                className="p-1 rounded-full text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSave}
              className="p-6 space-y-4 max-h-[82vh] overflow-y-auto text-xs"
            >
              {/* Step 1: Select Product from Website */}
              <div className="space-y-2.5 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <label className="block font-black text-slate-900">
                      1. Select Product from Your Website *
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Tapping this ad opens the selected product page.
                    </p>
                  </div>
                  {selectedProduct && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      <CheckCircle2 className="w-3 h-3" />
                      <span className="truncate max-w-[160px]">{selectedProduct.name}</span>
                    </span>
                  )}
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Search product by name, SKU, or category..."
                    className="w-full pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                  {filteredProducts.map((prod) => {
                    const isSelected = form.productId === prod.id;
                    return (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => handleSelectProduct(prod)}
                        className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all ${
                          isSelected
                            ? 'bg-rose-50 border-rose-500 ring-2 ring-rose-500/20'
                            : 'bg-white border-slate-200 hover:border-rose-300'
                        }`}
                      >
                        <img
                          src={prod.images?.[0]}
                          alt={prod.name}
                          className="w-10 h-10 rounded-lg object-cover shrink-0 border border-slate-100"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-slate-900 truncate text-[11px]">
                            {prod.name}
                          </p>
                          <p className="text-[10px] text-slate-500 truncate">
                            {formatPrice(prod.discountPrice)} • {prod.category}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Product Video */}
              <div className="space-y-2.5 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="block font-black text-slate-900 flex items-center gap-1.5">
                      <Video className="w-4 h-4 text-rose-600" />
                      <span>2. Product Video (Optional)</span>
                      {form.videoUrl.startsWith('data:video/') && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                          Clip Ready ({Math.round((form.videoUrl.length * 0.75) / 1024)} KB)
                        </span>
                      )}
                    </label>
                    <p className="text-[11px] text-slate-500">
                      ফোন থেকে ভিডিও আপলোড করলে অটো-কম্প্রেস হবে, অথবা YouTube / Facebook / TikTok / Google Drive / MP4 লিংক পেস্ট করুন
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={uploadingVideo}
                    onClick={() => videoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-rose-600 text-white rounded-xl text-[11px] font-bold transition-colors disabled:opacity-50"
                  >
                    {uploadingVideo ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{uploadingVideo ? `${videoProgress}%` : 'Upload Video'}</span>
                  </button>
                  <input
                    type="file"
                    ref={videoInputRef}
                    accept="video/mp4,video/webm,video/quicktime,video/*"
                    onChange={handleVideoFileSelected}
                    className="hidden"
                  />
                </div>

                {uploadingVideo && (
                  <div className="space-y-1 bg-white p-2.5 rounded-xl border border-slate-200">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                      <span>{videoStage || 'Compressing video...'}</span>
                      <span>{videoProgress}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-rose-600 transition-all duration-200"
                        style={{ width: `${videoProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {videoError && (
                  <div className="flex items-start gap-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{videoError}</span>
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={form.videoUrl.startsWith('data:video/') ? '' : form.videoUrl}
                    onChange={(e) => {
                      setVideoError('');
                      setForm({ ...form, videoUrl: e.target.value });
                    }}
                    placeholder={
                      form.videoUrl.startsWith('data:video/')
                        ? 'Uploaded video clip attached (click Clear to replace with URL)'
                        : 'Paste YouTube, Shorts, Facebook, TikTok, Google Drive, or .mp4 link...'
                    }
                    disabled={form.videoUrl.startsWith('data:video/')}
                    className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono text-[11px] disabled:bg-emerald-50/40 disabled:text-emerald-800"
                  />
                  {form.videoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setVideoError('');
                        setForm({ ...form, videoUrl: '' });
                      }}
                      className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-red-600 font-bold text-[11px] hover:bg-red-50"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {previewParsedVideo && (
                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-black aspect-video max-h-48">
                    <VideoPlayer
                      source={previewParsedVideo}
                      title={form.title || 'Ad video preview'}
                      poster={form.image}
                      muted
                      compact
                    />
                  </div>
                )}
              </div>

              {/* Step 3: Ad Copy & Poster */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Ad Headline *</label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g. Watch Ultra 9 Pro — Flash Deal!"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">
                    Short Promo Description
                  </label>
                  <textarea
                    rows={2}
                    value={form.subtitle}
                    onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                    placeholder="Short catchy message shown inside the ad card..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Button Text</label>
                  <input
                    type="text"
                    value={form.buttonText}
                    onChange={(e) => setForm({ ...form, buttonText: e.target.value })}
                    placeholder="View Product"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-800">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                      className="accent-rose-600 w-4 h-4 rounded"
                    />
                    <span>Show Active in Product Feeds</span>
                  </label>
                </div>

                <div className="sm:col-span-2 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-slate-700">
                      Ad Thumbnail / Poster Image (Auto-uses selected product image)
                    </label>
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => imageInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-900 text-white rounded-lg text-[11px] font-bold hover:bg-slate-800"
                    >
                      <Upload className="w-3 h-3" />
                      <span>{uploadingImage ? 'Compressing...' : 'Custom Image'}</span>
                    </button>
                    <input
                      type="file"
                      ref={imageInputRef}
                      accept="image/*"
                      onChange={handlePosterFileSelected}
                      className="hidden"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    {form.image && (
                      <img
                        src={form.image}
                        alt="Poster"
                        className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    )}
                    <input
                      type="text"
                      value={form.image}
                      onChange={(e) => setForm({ ...form, image: e.target.value })}
                      placeholder="Auto-filled from product or paste image URL..."
                      className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-[11px]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingAd(null);
                  }}
                  className="px-4 py-2 border border-slate-200 rounded-xl font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingImage || uploadingVideo}
                  className="px-5 py-2 bg-rose-600 text-white rounded-xl font-bold hover:bg-rose-700 flex items-center gap-1.5 disabled:opacity-50"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingAd ? 'Update Product Ad' : 'Publish Product Ad'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
