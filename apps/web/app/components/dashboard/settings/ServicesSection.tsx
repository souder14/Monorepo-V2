'use client';

import React, { useEffect, useState } from 'react';
import { Clock, Copy, DollarSign, Loader2, MoreHorizontal, Plus, Store, Trash2, X } from 'lucide-react';
import { Select } from '@/components/ui/Select';

type ServiceRow = {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  price: any;
  category: string;
  color: string;
  is_active: boolean;
  requires_deposit: boolean;
  deposit_amount: any | null;
};

type ProductRow = {
  id: string;
  name: string;
  description: string | null;
  price: any;
  type: 'product' | 'add_on';
  is_active: boolean;
};

function money(value: any) {
  const n = typeof value === 'string' ? Number(value) : typeof value === 'number' ? value : 0;
  if (!Number.isFinite(n)) return '$0.00';
  return `$${n.toFixed(2)}`;
}

const ServicesSection = () => {
  // Mock auth state
  const tenant = { id: 'mock-tenant-id' };
  const tenantUser = { tenant_id: 'mock-tenant-id' };
  const isAdmin = true;
  const tenantId = tenant?.id ?? tenantUser?.tenant_id ?? null;

  const [activeTab, setActiveTab] = useState<'services' | 'products'>('services');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [services, setServices] = useState<ServiceRow[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);

  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [serviceEditing, setServiceEditing] = useState<ServiceRow | null>(null);
  const [serviceForm, setServiceForm] = useState({
    name: '',
    duration_minutes: 60,
    price: 0,
    category: 'General',
    color: '#0ea5e9',
    requires_deposit: false,
    deposit_amount: 0,
  });

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [productEditing, setProductEditing] = useState<ProductRow | null>(null);
  const [productForm, setProductForm] = useState({
    name: '',
    type: 'product' as 'product' | 'add_on',
    price: 0,
  });

  const load = async () => {
    setIsLoading(true);
    await new Promise(r => setTimeout(r, 600)); // Mock delay

    if (tenantId) {
        setServices([
            { id: '1', name: 'Haircut', description: 'Standard cut', duration_minutes: 45, price: 50, category: 'Hair', color: '#0ea5e9', is_active: true, requires_deposit: false, deposit_amount: 0 },
            { id: '2', name: 'Color', description: 'Full color', duration_minutes: 120, price: 150, category: 'Color', color: '#ec4899', is_active: true, requires_deposit: true, deposit_amount: 50 },
        ]);
        setProducts([
            { id: '1', name: 'Premium Shampoo', description: null, price: 25, type: 'product', is_active: true },
        ]);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    if (!tenantId) {
      setIsLoading(false);
      return;
    }
    void load();
  }, [tenantId]);

  const openAddService = () => {
    setServiceEditing(null);
    setServiceForm({
      name: '',
      duration_minutes: 60,
      price: 0,
      category: 'General',
      color: '#0ea5e9',
      requires_deposit: false,
      deposit_amount: 0,
    });
    setServiceModalOpen(true);
  };

  const openEditService = (row: ServiceRow) => {
    setServiceEditing(row);
    setServiceForm({
      name: row.name,
      duration_minutes: row.duration_minutes ?? 60,
      price: typeof row.price === 'string' ? Number(row.price) : Number(row.price ?? 0),
      category: row.category ?? 'General',
      color: row.color ?? '#0ea5e9',
      requires_deposit: !!row.requires_deposit,
      deposit_amount:
        row.deposit_amount == null ? 0 : typeof row.deposit_amount === 'string' ? Number(row.deposit_amount) : Number(row.deposit_amount),
    });
    setServiceModalOpen(true);
  };

  const saveService = async () => {
    if (!isAdmin) {
      setError('Only admins can manage services.');
      return;
    }
    if (!serviceForm.name.trim()) {
      setError('Service name is required.');
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      await new Promise(r => setTimeout(r, 800)); // Mock save

      // Update local state
      if (serviceEditing) {
          setServices(prev => prev.map(s => s.id === serviceEditing.id ? { ...s, ...serviceForm, price: serviceForm.price, deposit_amount: serviceForm.requires_deposit ? serviceForm.deposit_amount : null } : s));
      } else {
          setServices(prev => [...prev, { id: Date.now().toString(), ...serviceForm, price: serviceForm.price, deposit_amount: serviceForm.requires_deposit ? serviceForm.deposit_amount : null, is_active: true, description: null }]);
      }

      setServiceModalOpen(false);
    } catch (e: any) {
      setError(e?.message || 'Failed to save service');
    } finally {
      setIsSaving(false);
    }
  };

  const deactivateService = async (row: ServiceRow) => {
    if (!isAdmin) {
      setError('Only admins can manage services.');
      return;
    }
    setIsSaving(true);
    try {
      await new Promise(r => setTimeout(r, 500));
      setServices(prev => prev.filter(s => s.id !== row.id)); // Just remove for mock
    } catch (e: any) {
      setError(e?.message || 'Failed to update service');
    } finally {
      setIsSaving(false);
    }
  };

  const openAddProduct = () => {
    setProductEditing(null);
    setProductForm({ name: '', type: 'product', price: 0 });
    setProductModalOpen(true);
  };

  const openEditProduct = (row: ProductRow) => {
    setProductEditing(row);
    setProductForm({
      name: row.name,
      type: row.type,
      price: typeof row.price === 'string' ? Number(row.price) : Number(row.price ?? 0),
    });
    setProductModalOpen(true);
  };

  const saveProduct = async () => {
    if (!isAdmin) {
      setError('Only admins can manage products.');
      return;
    }
    if (!productForm.name.trim()) {
      setError('Product name is required.');
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      await new Promise(r => setTimeout(r, 800)); // Mock save

       if (productEditing) {
          setProducts(prev => prev.map(p => p.id === productEditing.id ? { ...p, ...productForm } : p));
      } else {
          setProducts(prev => [...prev, { id: Date.now().toString(), ...productForm, is_active: true, description: null }]);
      }

      setProductModalOpen(false);
    } catch (e: any) {
      setError(e?.message || 'Failed to save product');
    } finally {
      setIsSaving(false);
    }
  };

  const deactivateProduct = async (row: ProductRow) => {
    if (!isAdmin) {
      setError('Only admins can manage products.');
      return;
    }
    setIsSaving(true);
    try {
      await new Promise(r => setTimeout(r, 500));
      setProducts(prev => prev.filter(p => p.id !== row.id));
    } catch (e: any) {
      setError(e?.message || 'Failed to update product');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-primary-500" />
      </div>
    );
  }

  const activeServices = services.filter((s) => s.is_active);
  const activeProducts = products.filter((p) => p.is_active);

  const productTypeOptions = [
    { value: 'product', label: 'Retail Product' },
    { value: 'add_on', label: 'Service Add-on' },
  ];

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl">
      {error && (
        <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-red-600 text-sm font-medium">
          {error}
        </div>
      )}

      <div className="flex p-1 bg-muted rounded-xl w-fit">
        <button
          onClick={() => setActiveTab('services')}
          className={`px-6 py-2 text-sm font-bold rounded-lg transition-all ${activeTab === 'services'
            ? 'bg-background text-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground'
            }`}
        >
          Services
        </button>
        <button
          onClick={() => setActiveTab('products')}
          className={`px-6 py-2 text-sm font-bold rounded-lg transition-all ${activeTab === 'products'
            ? 'bg-background text-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground'
            }`}
        >
          Products & Upsells
        </button>
      </div>

      {activeTab === 'services' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center p-6 bg-gradient-to-r from-primary-600 to-primary-500 dark:from-primary-900 dark:to-primary-800 rounded-2xl text-white shadow-lg relative overflow-hidden transition-colors duration-300">
            <div className="relative z-10">
              <h3 className="text-xl font-bold mb-1">Service Menu</h3>
              <p className="text-primary-100 text-sm">{activeServices.length} active services</p>
            </div>
            <div className="absolute right-0 top-0 bottom-0 w-64 bg-white/10 skew-x-12"></div>
            <button
              onClick={openAddService}
              disabled={!isAdmin || isSaving}
              className="relative z-10 flex items-center gap-2 px-4 py-2.5 bg-white text-primary-600 dark:text-primary-900 rounded-xl text-sm font-bold shadow-lg transition-transform active:scale-95 hover:bg-primary-50 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Plus size={18} /> Add Service
            </button>
          </div>

          <div className="grid gap-4">
            {activeServices.length === 0 ? (
              <div className="p-6 bg-card border border-border rounded-xl text-sm text-muted-foreground">
                No services yet. Add your first service to start taking bookings.
              </div>
            ) : (
              activeServices.map((service) => (
                <div
                  key={service.id}
                  className="flex items-center justify-between p-4 bg-card border border-border rounded-xl hover:border-primary-500/30 transition-all group hover:shadow-md"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-muted/30 flex items-center justify-center">
                      <div className="w-4 h-4 rounded-full" style={{ backgroundColor: service.color || '#0ea5e9' }} />
                    </div>
                    <div>
                      <h4 className="font-bold text-foreground text-lg">{service.name}</h4>
                      <div className="flex items-center gap-3 text-sm text-muted-foreground mt-0.5">
                        <span className="flex items-center gap-1">
                          <Clock size={14} /> {service.duration_minutes} min
                        </span>
                        <span className="w-1 h-1 rounded-full bg-border"></span>
                        <span className="font-medium text-foreground">{money(service.price)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => openEditService(service)}
                      disabled={!isAdmin || isSaving}
                      className="p-2 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
                      title="Edit"
                    >
                      <MoreHorizontal size={18} />
                    </button>
                    <button
                      onClick={() => deactivateService(service)}
                      disabled={!isAdmin || isSaving}
                      className="p-2 hover:bg-red-50 dark:hover:bg-red-900/10 rounded-lg text-muted-foreground hover:text-red-500 transition-colors disabled:opacity-50"
                      title="Deactivate"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'products' && (
        <div className="space-y-6">
          <div className="p-6 bg-card border border-dashed border-border rounded-2xl flex items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-foreground">Products & Upsells</h3>
              <p className="text-sm text-muted-foreground">{activeProducts.length} active items</p>
            </div>
            <button
              onClick={openAddProduct}
              disabled={!isAdmin || isSaving}
              className="flex items-center gap-2 px-4 py-2.5 bg-primary-600 hover:bg-primary-500 text-white rounded-xl text-sm font-bold shadow-lg shadow-primary-500/20 transition-transform active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Plus size={18} /> Add Item
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {activeProducts.length === 0 ? (
              <div className="p-6 bg-card border border-border rounded-xl text-sm text-muted-foreground md:col-span-2">
                No products yet.
              </div>
            ) : (
              activeProducts.map((prod) => (
                <div key={prod.id} className="flex items-center justify-between gap-4 p-4 bg-card border border-border rounded-xl group">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 bg-muted rounded-lg flex items-center justify-center">
                      <Store size={24} className="text-muted-foreground/50" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-primary-600 uppercase tracking-wide mb-0.5">
                        {prod.type === 'add_on' ? 'Service Add-on' : 'Retail Product'}
                      </div>
                      <h4 className="font-bold text-foreground">{prod.name}</h4>
                      <div className="text-sm font-medium text-muted-foreground mt-0.5">{money(prod.price)}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => openEditProduct(prod)}
                      disabled={!isAdmin || isSaving}
                      className="p-2 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
                      title="Edit"
                    >
                      <Copy size={18} />
                    </button>
                    <button
                      onClick={() => deactivateProduct(prod)}
                      disabled={!isAdmin || isSaving}
                      className="p-2 hover:bg-red-50 dark:hover:bg-red-900/10 rounded-lg text-muted-foreground hover:text-red-500 transition-colors disabled:opacity-50"
                      title="Deactivate"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Service modal */}
      {serviceModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setServiceModalOpen(false);
          }}
        >
          <div className="bg-card border border-border rounded-3xl w-full max-w-lg shadow-2xl animate-slide-up overflow-hidden">
            <div className="p-6 border-b border-border flex justify-between items-center bg-muted/10">
              <h3 className="font-bold text-foreground text-lg">
                {serviceEditing ? 'Edit Service' : 'Add Service'}
              </h3>
              <button
                onClick={() => setServiceModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Name</label>
                <input
                  type="text"
                  value={serviceForm.name}
                  onChange={(e) => setServiceForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl bg-muted/30 border border-border focus:bg-background focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Duration (min)</label>
                  <input
                    type="number"
                    min={0}
                    value={serviceForm.duration_minutes}
                    onChange={(e) => setServiceForm((p) => ({ ...p, duration_minutes: parseInt(e.target.value, 10) }))}
                    className="w-full px-4 py-3 rounded-xl bg-muted/30 border border-border focus:bg-background focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none transition-all"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Price ($)</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-3.5 w-4 h-4 text-muted-foreground" />
                    <input
                      type="number"
                      min={0}
                      step={0.01}
                      value={serviceForm.price}
                      onChange={(e) => setServiceForm((p) => ({ ...p, price: parseFloat(e.target.value) }))}
                      className="w-full pl-10 pr-4 py-3 rounded-xl bg-muted/30 border border-border focus:bg-background focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none transition-all"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Category</label>
                  <input
                    type="text"
                    value={serviceForm.category}
                    onChange={(e) => setServiceForm((p) => ({ ...p, category: e.target.value }))}
                    className="w-full px-4 py-3 rounded-xl bg-muted/30 border border-border focus:bg-background focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none transition-all"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Color</label>
                  <input
                    type="color"
                    value={serviceForm.color}
                    onChange={(e) => setServiceForm((p) => ({ ...p, color: e.target.value }))}
                    className="w-full h-12 px-3 py-2 rounded-xl bg-muted/30 border border-border"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between p-4 bg-muted/20 border border-border rounded-2xl">
                <div>
                  <div className="font-bold text-foreground text-sm">Require deposit</div>
                  <div className="text-xs text-muted-foreground">Optional booking deposit for this service.</div>
                </div>
                <button
                  type="button"
                  onClick={() => setServiceForm((p) => ({ ...p, requires_deposit: !p.requires_deposit }))}
                  className={`w-12 h-7 rounded-full relative transition-colors duration-200 ease-in-out ${serviceForm.requires_deposit ? 'bg-green-500' : 'bg-muted'}`}
                >
                  <div className={`absolute top-1 left-1 w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-200 ${serviceForm.requires_deposit ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>

              {serviceForm.requires_deposit && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Deposit Amount ($)</label>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    value={serviceForm.deposit_amount}
                    onChange={(e) => setServiceForm((p) => ({ ...p, deposit_amount: parseFloat(e.target.value) }))}
                    className="w-full px-4 py-3 rounded-xl bg-muted/30 border border-border focus:bg-background focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none transition-all"
                  />
                </div>
              )}

              <div className="pt-2">
                <button
                  onClick={saveService}
                  disabled={!isAdmin || isSaving}
                  className="w-full py-3.5 bg-primary-600 hover:bg-primary-500 text-white font-bold rounded-xl shadow-lg shadow-primary-500/20 transition-all active:scale-[0.98] flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSaving ? <Loader2 size={18} className="animate-spin" /> : null}
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Product modal */}
      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setProductModalOpen(false);
          }}
        >
          <div className="bg-card border border-border rounded-3xl w-full max-w-lg shadow-2xl animate-slide-up overflow-hidden">
            <div className="p-6 border-b border-border flex justify-between items-center bg-muted/10">
              <h3 className="font-bold text-foreground text-lg">
                {productEditing ? 'Edit Item' : 'Add Item'}
              </h3>
              <button
                onClick={() => setProductModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Name</label>
                <input
                  type="text"
                  value={productForm.name}
                  onChange={(e) => setProductForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl bg-muted/30 border border-border focus:bg-background focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Type</label>
                  <Select
                    value={productForm.type}
                    onChange={(val) => setProductForm((p) => ({ ...p, type: val }))}
                    options={productTypeOptions}
                    triggerClassName="py-3 bg-muted/30"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Price ($)</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-3.5 w-4 h-4 text-muted-foreground" />
                    <input
                      type="number"
                      min={0}
                      step={0.01}
                      value={productForm.price}
                      onChange={(e) => setProductForm((p) => ({ ...p, price: parseFloat(e.target.value) }))}
                      className="w-full pl-10 pr-4 py-3 rounded-xl bg-muted/30 border border-border focus:bg-background focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none transition-all"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={saveProduct}
                  disabled={!isAdmin || isSaving}
                  className="w-full py-3.5 bg-primary-600 hover:bg-primary-500 text-white font-bold rounded-xl shadow-lg shadow-primary-500/20 transition-all active:scale-[0.98] flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSaving ? <Loader2 size={18} className="animate-spin" /> : null}
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ServicesSection;