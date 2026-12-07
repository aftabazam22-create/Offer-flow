import React, { useState, useEffect, useRef } from 'react';
import {
  Save,
  Phone,
  Truck,
  Bell,
  ShieldCheck,
  Database,
  Upload,
  Trash2,
  Image as ImageIcon,
  Loader2,
  UserPlus,
  Users,
  Copy,
  Check,
  LayoutTemplate,
  FileText,
  Mail,
  MapPin,
  Globe,
} from 'lucide-react';
import { SiteSettings, AdminRecord } from '../../types.js';
import { api } from '../../services/api.js';
import { ADMIN_UID, ADMIN_EMAIL } from '../../firebase.js';
import { useStore } from '../../context/StoreContext.js';
import { compressImageFile } from '../../utils/imageUtils.js';
import firebaseConfig from '../../../firebase-applet-config.json';

function sanitizeNumericInput(val: string): string {
  const digits = val.replace(/[^0-9]/g, '');
  if (digits === '') return '';
  return digits.replace(/^0+(?=\d)/, '');
}

export const AdminSettings: React.FC = () => {
  const { settings, adminUser, showToast } = useStore();
  const [formData, setFormData] = useState<SiteSettings>(settings);
  const [dhakaChargeText, setDhakaChargeText] = useState(
    String(settings.deliveryChargeInsideDhaka ?? 70)
  );
  const [outsideChargeText, setOutsideChargeText] = useState(
    String(settings.deliveryChargeOutsideDhaka ?? 120)
  );
  const [freeThresholdText, setFreeThresholdText] = useState(
    String(settings.freeDeliveryThreshold ?? 3000)
  );
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  // Multi-admin management state
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [loadingAdmins, setLoadingAdmins] = useState(false);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'Admin' | 'Super Admin'>('Admin');
  const [addingAdmin, setAddingAdmin] = useState(false);
  const [removingUid, setRemovingUid] = useState<string | null>(null);
  const [copiedSelfUid, setCopiedSelfUid] = useState(false);

  const loadAdmins = async () => {
    setLoadingAdmins(true);
    try {
      const list = await api.getAdmins();
      setAdmins(list);
    } catch {
      // Ignore if rules/auth not ready
    } finally {
      setLoadingAdmins(false);
    }
  };

  useEffect(() => {
    loadAdmins();
  }, []);

  useEffect(() => {
    setFormData(settings);
    setDhakaChargeText(String(settings.deliveryChargeInsideDhaka ?? 70));
    setOutsideChargeText(String(settings.deliveryChargeOutsideDhaka ?? 120));
    setFreeThresholdText(String(settings.freeDeliveryThreshold ?? 3000));
  }, [settings]);

  const handleAddAdmin = async () => {
    const cleanUid = newAdminUid.trim();
    if (!cleanUid || !/^[a-zA-Z0-9_-]{4,128}$/.test(cleanUid)) {
      showToast('Please paste a valid Firebase UID from the other phone.');
      return;
    }
    const cleanName = newAdminName.trim() || newAdminEmail.trim().split('@')[0] || 'Store Admin';
    setAddingAdmin(true);
    try {
      const created = await api.addAdmin({
        uid: cleanUid,
        email: newAdminEmail.trim(),
        name: cleanName,
        role: newAdminRole,
      });
      setAdmins((prev) => [...prev.filter((a) => a.uid !== created.uid), created]);
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminName('');
      showToast('Admin account authorized! That phone can now log in.');
    } catch (err: any) {
      showToast(err?.message || 'Failed to add authorized admin');
    } finally {
      setAddingAdmin(false);
    }
  };

  const handleRemoveAdmin = async (uid: string) => {
    setRemovingUid(uid);
    try {
      await api.removeAdmin(uid);
      setAdmins((prev) => prev.filter((a) => a.uid !== uid));
      showToast('Admin access removed');
    } catch (err: any) {
      showToast(err?.message || 'Failed to remove admin');
    } finally {
      setRemovingUid(null);
    }
  };

  const handleLogoFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const dataUrl = await compressImageFile(file, 400, 0.85, 160000);
      const next: SiteSettings = { ...formData, logoUrl: dataUrl };
      setFormData(next);
      await api.updateSettings(next);
      showToast('Store picture updated & published!');
    } catch {
      showToast('Failed to upload store picture');
    } finally {
      setUploadingLogo(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleRemoveLogo = async () => {
    const next: SiteSettings = { ...formData, logoUrl: '' };
    setFormData(next);
    try {
      await api.updateSettings(next);
      showToast('Store picture removed');
    } catch {
      showToast('Failed to remove store picture');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload: SiteSettings = {
      ...formData,
      deliveryChargeInsideDhaka: Math.max(0, Number(dhakaChargeText) || 0),
      deliveryChargeOutsideDhaka: Math.max(0, Number(outsideChargeText) || 0),
      freeDeliveryThreshold: Math.max(0, Number(freeThresholdText) || 0),
    };
    try {
      await api.updateSettings(payload);
      showToast('Settings saved to Cloud Firestore');
    } catch {
      showToast('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between bg-white p-6 rounded-3xl border border-slate-100 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900">
            System &amp; Marketplace Settings
          </h1>
          <p className="text-xs text-slate-500">
            Customize website name, logo, footer, contact details, policies, delivery rates, and cloud database
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-2 px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-md transition-all disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Settings'}</span>
        </button>
      </div>

      {/* Firebase Cloud Database Status */}
      <div className="bg-slate-900 text-white p-6 rounded-3xl space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Cloud Firestore Database Connected</h2>
              <p className="text-[11px] text-slate-400">
                Project: <span className="font-mono text-slate-200">{firebaseConfig.projectId}</span> • Your UID:{' '}
                <span className="font-mono text-slate-200">{adminUser?.uid}</span>
              </p>
            </div>
          </div>
          {adminUser?.uid && (
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(adminUser.uid);
                  setCopiedSelfUid(true);
                  showToast('Your Admin UID copied');
                  setTimeout(() => setCopiedSelfUid(false), 2000);
                } catch {}
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold self-start sm:self-auto transition-colors"
            >
              {copiedSelfUid ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedSelfUid ? 'UID Copied' : 'Copy My UID'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Multi-Phone / Multi-Gmail Authorized Admin Accounts */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-xs space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Users className="w-4 h-4 text-rose-600" />
              <span>Authorized Admin Accounts (Multi-Phone Access)</span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
              Add another phone&apos;s Gmail account UID so it can sign in to this Admin Panel. On the other phone, sign in once inside Admin Login to copy its UID, then paste it here.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {/* Primary Built-in Owner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-slate-900">Primary Store Owner</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black uppercase">
                  Super Admin
                </span>
              </div>
              <p className="text-[11px] text-slate-600 truncate">
                {ADMIN_EMAIL} • UID: <span className="font-mono">{ADMIN_UID}</span>
              </p>
            </div>
            <span className="text-[10px] font-bold text-emerald-700 shrink-0">Always Active</span>
          </div>

          {loadingAdmins ? (
            <div className="flex items-center gap-2 text-xs text-slate-400 py-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Loading authorized admins...</span>
            </div>
          ) : (
            admins
              .filter((a) => a.uid !== ADMIN_UID)
              .map((adm) => (
                <div
                  key={adm.uid}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900">{adm.name}</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
                        {adm.role}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      {adm.email ? `${adm.email} • ` : ''}UID: <span className="font-mono">{adm.uid}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={removingUid === adm.uid}
                    onClick={() => handleRemoveAdmin(adm.uid)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-red-50 text-red-600 border border-slate-200 text-[11px] font-bold self-start sm:self-auto transition-colors disabled:opacity-50"
                  >
                    {removingUid === adm.uid ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Trash2 className="w-3 h-3" />
                    )}
                    <span>Remove</span>
                  </button>
                </div>
              ))
          )}
        </div>

        {/* Add Secondary Phone / Gmail UID */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
          <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <UserPlus className="w-3.5 h-3.5 text-rose-600" />
            <span>Authorize Another Phone&apos;s Account</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Firebase Account UID *
              </label>
              <input
                type="text"
                value={newAdminUid}
                onChange={(e) => setNewAdminUid(e.target.value)}
                placeholder="Paste UID copied from other phone"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono text-[11px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Gmail / Email (Reference)
              </label>
              <input
                type="email"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="otherphone@gmail.com"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Admin Label / Name *
              </label>
              <input
                type="text"
                value={newAdminName}
                onChange={(e) => setNewAdminName(e.target.value)}
                placeholder="e.g. Second Phone"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Role</label>
              <select
                value={newAdminRole}
                onChange={(e) =>
                  setNewAdminRole(e.target.value === 'Super Admin' ? 'Super Admin' : 'Admin')
                }
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold"
              >
                <option value="Admin">Admin</option>
                <option value="Super Admin">Super Admin</option>
              </select>
            </div>
          </div>
          <button
            type="button"
            disabled={addingAdmin || !newAdminUid.trim()}
            onClick={handleAddAdmin}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-rose-600 text-white text-xs font-bold transition-colors disabled:opacity-50"
          >
            {addingAdmin ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
            <span>{addingAdmin ? 'Authorizing...' : 'Authorize This Admin UID'}</span>
          </button>
        </div>
      </div>

      {/* Store Picture / Logo & Brand Identity */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-xs space-y-5">
        <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <Phone className="w-4 h-4 text-rose-600" />
          <span>Store Picture, Identity &amp; WhatsApp Ordering</span>
        </h2>

        {/* Store Picture Uploader */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-20 h-20 rounded-2xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0 shadow-xs">
            {formData.logoUrl ? (
              <img
                src={formData.logoUrl}
                alt={formData.websiteName || 'Store Logo'}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-slate-400">
                <ImageIcon className="w-6 h-6 mb-1" />
                <span className="text-[9px] font-bold uppercase">No Pic</span>
              </div>
            )}
          </div>

          <div className="flex-1 space-y-2 text-xs">
            <div>
              <h3 className="font-bold text-slate-900">Store Profile Picture / Logo</h3>
              <p className="text-[11px] text-slate-500">
                Shown in the storefront header, mobile menu, footer, and admin portal.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="file"
                ref={logoInputRef}
                accept="image/*"
                onChange={handleLogoFileSelected}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingLogo}
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-rose-600 text-white font-bold transition-colors disabled:opacity-50"
              >
                {uploadingLogo ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>{uploadingLogo ? 'Uploading...' : 'Upload Store Picture'}</span>
              </button>

              {formData.logoUrl && (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white hover:bg-red-50 text-red-600 border border-slate-200 font-bold transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>

            <input
              type="text"
              value={formData.logoUrl || ''}
              onChange={(e) => setFormData({ ...formData, logoUrl: e.target.value })}
              placeholder="Or paste store image URL..."
              className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-mono text-[11px]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Site Title</label>
            <input
              type="text"
              value={formData.websiteName}
              onChange={(e) => setFormData({ ...formData, websiteName: e.target.value })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Tagline</label>
            <input
              type="text"
              value={formData.tagline}
              onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              WhatsApp Order Number (e.g. 01745329020) *
            </label>
            <input
              type="text"
              required
              value={formData.whatsappNumber}
              onChange={(e) => setFormData({ ...formData, whatsappNumber: e.target.value })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-emerald-600 font-bold"
            />
            <span className="text-[10px] text-slate-400 mt-1 block">
              International prefix 88 will be automatically handled for wa.me links.
            </span>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Contact Phone</label>
            <input
              type="text"
              value={formData.contactPhone}
              onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
              <Mail className="w-3.5 h-3.5 text-rose-500" />
              <span>Contact Email</span>
            </label>
            <input
              type="email"
              value={formData.contactEmail || ''}
              onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
              placeholder="support@yourstore.com"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-rose-500" />
              <span>Store Address</span>
            </label>
            <input
              type="text"
              value={formData.storeAddress || ''}
              onChange={(e) => setFormData({ ...formData, storeAddress: e.target.value })}
              placeholder="Dhaka, Bangladesh"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
              <Globe className="w-3.5 h-3.5 text-blue-600" />
              <span>Facebook Page Link</span>
            </label>
            <input
              type="url"
              value={formData.facebookPage || ''}
              onChange={(e) => setFormData({ ...formData, facebookPage: e.target.value })}
              placeholder="https://facebook.com/yourpage"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-[11px]"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
              <Globe className="w-3.5 h-3.5 text-slate-800" />
              <span>TikTok Profile Link</span>
            </label>
            <input
              type="url"
              value={formData.tiktokLink || ''}
              onChange={(e) => setFormData({ ...formData, tiktokLink: e.target.value })}
              placeholder="https://tiktok.com/@yourstore"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-[11px]"
            />
          </div>
        </div>
      </div>

      {/* Logistics & Delivery Rates */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Truck className="w-4 h-4 text-emerald-600" />
            <span>Bangladesh Delivery Rates &amp; Free Shipping</span>
          </h2>

          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none px-3.5 py-2 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-colors">
            <input
              type="checkbox"
              checked={Boolean(formData.freeDeliveryEnabled)}
              onChange={async (e) => {
                const enabled = e.target.checked;
                const next: SiteSettings = {
                  ...formData,
                  freeDeliveryEnabled: enabled,
                  deliveryChargeInsideDhaka: Math.max(0, Number(dhakaChargeText) || 0),
                  deliveryChargeOutsideDhaka: Math.max(0, Number(outsideChargeText) || 0),
                  freeDeliveryThreshold: Math.max(0, Number(freeThresholdText) || 0),
                };
                setFormData(next);
                try {
                  await api.updateSettings(next);
                  showToast(
                    enabled
                      ? 'Free Delivery option turned ON'
                      : 'Free Delivery option turned OFF (Standard charges apply)'
                  );
                } catch {
                  showToast('Failed to update Free Delivery setting');
                }
              }}
              className="w-4 h-4 accent-emerald-600 rounded"
            />
            <span className="text-xs font-bold text-slate-800">Free Delivery Option</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                formData.freeDeliveryEnabled
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              {formData.freeDeliveryEnabled ? 'ON' : 'OFF'}
            </span>
          </label>
        </div>

        <p className="text-[11px] text-slate-500 bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-100">
          {formData.freeDeliveryEnabled
            ? `Free delivery is currently ON for orders of ${freeThresholdText || 0}৳ or more.`
            : 'Free delivery is currently OFF. Customers will always pay standard Inside/Outside Dhaka delivery charges even on orders above ৳3,000.'}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Delivery Inside Dhaka (৳)</label>
            <input
              type="text"
              inputMode="numeric"
              value={dhakaChargeText}
              placeholder="70"
              onChange={(e) => {
                const clean = sanitizeNumericInput(e.target.value);
                setDhakaChargeText(clean);
                setFormData({ ...formData, deliveryChargeInsideDhaka: Number(clean) || 0 });
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Delivery Outside Dhaka (৳)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={outsideChargeText}
              placeholder="120"
              onChange={(e) => {
                const clean = sanitizeNumericInput(e.target.value);
                setOutsideChargeText(clean);
                setFormData({ ...formData, deliveryChargeOutsideDhaka: Number(clean) || 0 });
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
            />
          </div>

          <div className={formData.freeDeliveryEnabled ? '' : 'opacity-60'}>
            <label className="block font-bold text-slate-700 mb-1">
              Free Delivery Threshold (৳){' '}
              {!formData.freeDeliveryEnabled && (
                <span className="text-[10px] font-semibold text-slate-400">(OFF)</span>
              )}
            </label>
            <input
              type="text"
              inputMode="numeric"
              disabled={!formData.freeDeliveryEnabled}
              value={freeThresholdText}
              placeholder="3000"
              onChange={(e) => {
                const clean = sanitizeNumericInput(e.target.value);
                setFreeThresholdText(clean);
                setFormData({ ...formData, freeDeliveryThreshold: Number(clean) || 0 });
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-emerald-600 disabled:cursor-not-allowed"
            />
          </div>
        </div>
      </div>

      {/* Announcement Bar */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-500" />
            <span>Top Announcement Banner</span>
          </h2>
          <label className="flex items-center gap-2 cursor-pointer text-xs font-bold">
            <input
              type="checkbox"
              checked={formData.announcementBarActive}
              onChange={(e) =>
                setFormData({ ...formData, announcementBarActive: e.target.checked })
              }
              className="accent-rose-600"
            />
            <span>Show Announcement Bar</span>
          </label>
        </div>

        <div className="text-xs">
          <label className="block font-bold text-slate-700 mb-1">Banner Announcement Text</label>
          <input
            type="text"
            value={formData.announcementBarText}
            onChange={(e) => setFormData({ ...formData, announcementBarText: e.target.value })}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
          />
        </div>
      </div>

      {/* Full Footer Customization */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <LayoutTemplate className="w-4 h-4 text-rose-600" />
              <span>Full Footer Customization</span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Edit every footer heading, description, WhatsApp box text, trust badges, copyright, and credit line.
            </p>
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer select-none px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700">
            <input
              type="checkbox"
              checked={formData.showFooterTrustBar !== false}
              onChange={(e) =>
                setFormData({ ...formData, showFooterTrustBar: e.target.checked })
              }
              className="accent-rose-600"
            />
            <span>Show Top Trust Badges</span>
          </label>
        </div>

        <div className="text-xs">
          <label className="block font-bold text-slate-700 mb-1">
            Footer About / Store Description
          </label>
          <textarea
            rows={2}
            value={formData.footerDescription || ''}
            onChange={(e) => setFormData({ ...formData, footerDescription: e.target.value })}
            placeholder="Short description of your store shown below the logo in the footer..."
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Explore Links Column Title
            </label>
            <input
              type="text"
              value={formData.footerExploreTitle || ''}
              onChange={(e) => setFormData({ ...formData, footerExploreTitle: e.target.value })}
              placeholder="Explore Marketplace"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Support Links Column Title
            </label>
            <input
              type="text"
              value={formData.footerSupportTitle || ''}
              onChange={(e) => setFormData({ ...formData, footerSupportTitle: e.target.value })}
              placeholder="Customer Support"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              WhatsApp Order Box Title
            </label>
            <input
              type="text"
              value={formData.footerWhatsappTitle || ''}
              onChange={(e) => setFormData({ ...formData, footerWhatsappTitle: e.target.value })}
              placeholder="Order Direct via WhatsApp"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Footer Location / Country Label
            </label>
            <input
              type="text"
              value={formData.footerLocation || ''}
              onChange={(e) => setFormData({ ...formData, footerLocation: e.target.value })}
              placeholder="Bangladesh"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>
        </div>

        <div className="text-xs">
          <label className="block font-bold text-slate-700 mb-1">
            WhatsApp Order Box Description
          </label>
          <textarea
            rows={2}
            value={formData.footerWhatsappDesc || ''}
            onChange={(e) => setFormData({ ...formData, footerWhatsappDesc: e.target.value })}
            placeholder="Message shown inside the WhatsApp quick-order card in the footer..."
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2 border-t border-slate-100">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Copyright Line</label>
            <input
              type="text"
              value={formData.footerCopyright}
              onChange={(e) => setFormData({ ...formData, footerCopyright: e.target.value })}
              placeholder="© Your Store — All Rights Reserved"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-bold text-slate-700">Creator / Developer Credit</label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-slate-600">
                <input
                  type="checkbox"
                  checked={formData.showFooterCredit !== false}
                  onChange={(e) =>
                    setFormData({ ...formData, showFooterCredit: e.target.checked })
                  }
                  className="accent-rose-600"
                />
                <span>Show Credit</span>
              </label>
            </div>
            <input
              type="text"
              disabled={formData.showFooterCredit === false}
              value={formData.footerCredit}
              onChange={(e) => setFormData({ ...formData, footerCredit: e.target.value })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold disabled:opacity-50"
            />
          </div>
        </div>
      </div>

      {/* About Us & Store Policies */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-xs space-y-4">
        <div>
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <FileText className="w-4 h-4 text-slate-700" />
            <span>About Us &amp; Store Policies</span>
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Displayed on the About Us, Delivery Info, Return Policy, Privacy Policy, and Terms pages.
          </p>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">About Us Content</label>
            <textarea
              rows={3}
              value={formData.aboutUs || ''}
              onChange={(e) => setFormData({ ...formData, aboutUs: e.target.value })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Delivery Information</label>
            <textarea
              rows={2}
              value={formData.deliveryInformation || ''}
              onChange={(e) =>
                setFormData({ ...formData, deliveryInformation: e.target.value })
              }
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Return &amp; Refund Policy</label>
            <textarea
              rows={2}
              value={formData.returnPolicy || ''}
              onChange={(e) => setFormData({ ...formData, returnPolicy: e.target.value })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Privacy Policy</label>
              <textarea
                rows={3}
                value={formData.privacyPolicy || ''}
                onChange={(e) => setFormData({ ...formData, privacyPolicy: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Terms &amp; Conditions</label>
              <textarea
                rows={3}
                value={formData.termsAndConditions || ''}
                onChange={(e) =>
                  setFormData({ ...formData, termsAndConditions: e.target.value })
                }
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl text-xs font-bold shadow-lg shadow-rose-600/25 transition-all"
        >
          {saving ? 'Saving...' : 'Save Site Settings'}
        </button>
      </div>
    </form>
  );
};
