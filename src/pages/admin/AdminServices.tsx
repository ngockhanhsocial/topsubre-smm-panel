import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import ServiceServersDialog from "@/components/admin/ServiceServersDialog";
import { Plus, Trash2, Edit, Save, Download, Upload, RefreshCw, Server, Box, ChevronUp, ChevronDown, Eye, EyeOff, ArrowRight, MoreVertical, Copy, Zap, Settings, FileDown, FileUp, AlertCircle } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import SweetAlert from "@/components/SweetAlert";
import ServiceForm, { defaultServiceForm, ServiceFormData, serviceToForm, formToPayload } from "@/components/admin/ServiceForm";
import { Alert, AlertDescription } from "@/components/ui/alert";

const formatVND = (n: number) => {
  if (!n || isNaN(n)) return "0₫";
  return new Intl.NumberFormat("vi-VN").format(n) + "₫";
};

type SortOrder = { field: string; direction: "asc" | "desc" };

export default function AdminServices() {
  const { toast } = useToast();

  // Main state - Initialize with empty arrays to prevent undefined errors
  const [platforms, setPlatforms] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [providers, setProviders] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("platforms");
  const [error, setError] = useState<string | null>(null);

  // Dialogs
  const [platDialog, setPlatDialog] = useState(false);
  const [editPlat, setEditPlat] = useState<any | null>(null);
  const [platForm, setPlatForm] = useState({ name: "", slug: "", icon: "", logo_url: "", description: "", is_active: true, sort_order: 0, auto_getlink: false });

  const [catDialog, setCatDialog] = useState(false);
  const [editCat, setEditCat] = useState<any | null>(null);
  const [catForm, setCatForm] = useState({ name: "", slug: "", icon: "", description: "", platform_id: "", is_active: true, sort_order: 0, enable_bulk_order: false });

  const [svcDialog, setSvcDialog] = useState(false);
  const [editSvc, setEditSvc] = useState<any | null>(null);
  const [svcForm, setSvcForm] = useState<ServiceFormData>(defaultServiceForm);

  // Ranks for pricing
  const [ranks, setRanks] = useState<any[]>([]);

  // Filters
  const [filterPlatform, setFilterPlatform] = useState("all");
  const [filterCategory, setFilterCategory] = useState("all");

  // Import/Export
  const [importDialog, setImportDialog] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<any>(null);

  // API Import dialog
  const [apiImportDialog, setApiImportDialog] = useState(false);
  const [apiImportProvider, setApiImportProvider] = useState("");
  const [apiImportServices, setApiImportServices] = useState<any[]>([]);
  const [apiImportSelected, setApiImportSelected] = useState<Set<number>>(new Set());
  const [apiImportLoading, setApiImportLoading] = useState(false);
  const [apiImportSaving, setApiImportSaving] = useState(false);
  const [apiImportCategory, setApiImportCategory] = useState("");
  const [apiImportMarkup, setApiImportMarkup] = useState("0");

  // Smart category import
  const [smartImportDialog, setSmartImportDialog] = useState(false);
  const [smartImportCat, setSmartImportCat] = useState<any>(null);
  const [smartImportProvider, setSmartImportProvider] = useState("");
  const [smartImportKeyword, setSmartImportKeyword] = useState("");
  const [smartImportServices, setSmartImportServices] = useState<any[]>([]);
  const [smartImportFiltered, setSmartImportFiltered] = useState<any[]>([]);
  const [smartImportSelected, setSmartImportSelected] = useState<Set<number>>(new Set());
  const [smartImportLoading, setSmartImportLoading] = useState(false);
  const [smartImportSaving, setSmartImportSaving] = useState(false);
  const [smartImportMarkup, setSmartImportMarkup] = useState("0");

  // Auto pricing dialog
  const [autoPriceDialog, setAutoPriceDialog] = useState(false);
  const [autoPriceMarkup, setAutoPriceMarkup] = useState("0");
  const [autoPriceMode, setAutoPriceMode] = useState<"set" | "increase">("set");
  const [autoPriceApplying, setAutoPriceApplying] = useState(false);

  // Selection
  const [selectedPlatIds, setSelectedPlatIds] = useState<Set<string>>(new Set());
  const [selectedCatIds, setSelectedCatIds] = useState<Set<string>>(new Set());
  const [selectedSvcIds, setSelectedSvcIds] = useState<Set<string>>(new Set());

  // Move dialog
  const [moveDialog, setMoveDialog] = useState(false);
  const [moveTargetCategory, setMoveTargetCategory] = useState("");

  // Service multi-server dialog
  const [serversDialog, setServersDialog] = useState(false);
  const [serversSvc, setServersSvc] = useState<any>(null);

  // Sweet Alert
  const [sweetAlert, setSweetAlert] = useState<{ open: boolean; type: "success" | "error" | "info" | "warning"; title: string; description: string }>({ open: false, type: "success", title: "", description: "" });
  const showAlert = (type: "success" | "error" | "warning", title: string, description: string) => setSweetAlert({ open: true, type, title, description });

  // ========== CORE FETCH FUNCTION ==========
  const fetchAll = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);

      // Fetch with proper error handling for each request
      const [platRes, catRes, svcRes, provRes, orderRes, rankRes] = await Promise.all([
        supabase.from("platforms").select("*").order("sort_order").then(res => ({ ...res, data: res.data || [] })),
        supabase.from("categories").select("*, platforms(name, icon)").order("sort_order").then(res => ({ ...res, data: res.data || [] })),
        supabase.from("services").select("id, category_id, name, description, price_per_1000, min_quantity, max_quantity, provider_service_id, provider_id, is_active, sort_order, created_at, order_mode, enable_reactions, name_color, server_status, server_status_color, reaction_mode, service_type, allow_dripfeed, allow_refill, allow_cancel, avg_completion_time, rank_prices, categories(name, platform_id, platforms(name)), api_providers(name)").order("sort_order").then(res => ({ ...res, data: res.data || [] })),
        supabase.from("api_providers").select("id, name, is_active").order("name").then(res => ({ ...res, data: res.data || [] })),
        supabase.from("orders").select("charge, status, service_id, services(category_id, categories(platform_id))").in("status", ["completed", "processing"]).then(res => ({ ...res, data: res.data || [] })),
        supabase.from("ranks").select("*").eq("is_active", true).order("sort_order").then(res => ({ ...res, data: res.data || [] })),
      ]);

      // Check for errors
      if (platRes.error) throw new Error(`Platforms error: ${platRes.error.message}`);
      if (catRes.error) throw new Error(`Categories error: ${catRes.error.message}`);
      if (svcRes.error) throw new Error(`Services error: ${svcRes.error.message}`);
      if (provRes.error) throw new Error(`Providers error: ${provRes.error.message}`);

      // Set state with guaranteed non-null values
      setPlatforms(Array.isArray(platRes.data) ? platRes.data : []);
      setCategories(Array.isArray(catRes.data) ? catRes.data : []);
      // Merge admin-only cost_price via SECURITY DEFINER RPC
      const svcData = Array.isArray(svcRes.data) ? svcRes.data : [];
      try {
        const { data: costs } = await supabase.rpc("admin_get_services_cost");
        const costMap = new Map<string, number>((costs || []).map((c: any) => [c.id, Number(c.cost_price) || 0]));
        setServices(svcData.map((s: any) => ({ ...s, cost_price: costMap.get(s.id) ?? 0 })));
      } catch {
        setServices(svcData.map((s: any) => ({ ...s, cost_price: 0 })));
      }
      setProviders(Array.isArray(provRes.data) ? provRes.data : []);
      setOrders(Array.isArray(orderRes.data) ? orderRes.data : []);
      setRanks(Array.isArray(rankRes.data) ? rankRes.data : []);
      setSelectedPlatIds(new Set());
      setSelectedCatIds(new Set());
      setSelectedSvcIds(new Set());
    } catch (err: any) {
      const errorMsg = err?.message || "Lỗi tải dữ liệu không xác định";
      console.error("FetchAll error:", err);
      setError(errorMsg);
      showAlert("error", "Lỗi tải dữ liệu", errorMsg);
      // Set empty arrays on error to prevent undefined errors
      setPlatforms([]);
      setCategories([]);
      setServices([]);
      setProviders([]);
      setOrders([]);
      setRanks([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // ========== Generic helpers ==========
  const toggleSet = (set: Set<string>, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };

  const bulkDelete = async (table: string, ids: Set<string>, label: string) => {
    if (ids.size === 0) return;
    try {
      for (const id of Array.from(ids)) {
        const { error } = await supabase.from(table as any).delete().eq("id", id);
        if (error) throw error;
      }
      showAlert("success", "Xóa thành công", `Đã xóa ${ids.size} ${label}`);
      await fetchAll();
    } catch (err: any) {
      showAlert("error", "Lỗi xóa", err.message);
    }
  };

  const moveItem = async (table: string, items: any[], index: number, direction: "up" | "down") => {
    if ((direction === "up" && index === 0) || (direction === "down" && index === (items?.length || 0) - 1)) return;
    const swapIdx = direction === "up" ? index - 1 : index + 1;
    const a = items[index], b = items[swapIdx];
    if (!a || !b) return;
    try {
      const [err1, err2] = await Promise.all([
        supabase.from(table as any).update({ sort_order: b.sort_order }).eq("id", a.id).then(res => res.error),
        supabase.from(table as any).update({ sort_order: a.sort_order }).eq("id", b.id).then(res => res.error),
      ]);
      if (err1 || err2) throw err1 || err2;
      await fetchAll();
    } catch (err: any) {
      showAlert("error", "Lỗi", err.message);
    }
  };

  const updateSortOrder = async (table: string, id: string, newOrder: number) => {
    try {
      const { error } = await supabase.from(table as any).update({ sort_order: newOrder }).eq("id", id);
      if (error) throw error;
      await fetchAll();
    } catch (err: any) {
      showAlert("error", "Lỗi", err.message);
    }
  };

  // ========== PLATFORM CRUD ==========
  const openPlatDialog = (p?: any) => {
    setEditPlat(p || null);
    setPlatForm({
      name: p?.name || "",
      slug: p?.slug || "",
      icon: p?.icon || "",
      logo_url: p?.logo_url || "",
      description: p?.description || "",
      is_active: p?.is_active ?? true,
      sort_order: p?.sort_order || 0,
      auto_getlink: p?.auto_getlink ?? false,
    });
    setPlatDialog(true);
  };

  const savePlat = async () => {
    if (!platForm.name?.trim()) {
      showAlert("error", "Lỗi", "Tên nền tảng không được trống");
      return;
    }
    const payload = {
      ...platForm,
      slug: platForm.slug || platForm.name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, ""),
      logo_url: platForm.logo_url || null,
    };
    try {
      const { error } = editPlat
        ? await supabase.from("platforms").update(payload).eq("id", editPlat.id)
        : await supabase.from("platforms").insert(payload);
      if (error) throw error;
      showAlert("success", editPlat ? "Đã cập nhật" : "Đã thêm", editPlat ? "Nền tảng đã cập nhật" : "Nền tảng mới đã được thêm");
      setPlatDialog(false);
      await fetchAll();
    } catch (err: any) {
      showAlert("error", "Lỗi", err.message);
    }
  };

  const togglePlatActive = async (id: string, active: boolean) => {
    try {
      const { error } = await supabase.from("platforms").update({ is_active: active }).eq("id", id);
      if (error) throw error;
      await fetchAll();
    } catch (err: any) {
      showAlert("error", "Lỗi", err.message);
    }
  };

  const deletePlatform = async (id: string) => {
    if (!confirm("Xóa nền tảng này?")) return;
    try {
      const { error } = await supabase.from("platforms").delete().eq("id", id);
      if (error) throw error;
      showAlert("success", "Đã xóa", "Nền tảng đã được xóa");
      await fetchAll();
    } catch (err: any) {
      showAlert("error", "Lỗi", err.message);
    }
  };

  // ========== CATEGORY CRUD ==========
  const openCatDialog = (cat?: any) => {
    setEditCat(cat || null);
    setCatForm({
      name: cat?.name || "",
      slug: cat?.slug || "",
      icon: cat?.icon || "",
      description: cat?.description || "",
      platform_id: cat?.platform_id || "",
      is_active: cat?.is_active ?? true,
      sort_order: cat?.sort_order || 0,
      enable_bulk_order: cat?.enable_bulk_order ?? false,
    });
    setCatDialog(true);
  };

  const saveCat = async () => {
    if (!catForm.name?.trim()) {
      showAlert("error", "Lỗi", "Tên danh mục không được trống");
      return;
    }
    const payload = {
      ...catForm,
      slug: catForm.slug || catForm.name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, ""),
      platform_id: catForm.platform_id || null,
    };
    try {
      const { error } = editCat
        ? await supabase.from("categories").update(payload).eq("id", editCat.id)
        : await supabase.from("categories").insert(payload);
      if (error) throw error;
      showAlert("success", editCat ? "Đã cập nhật" : "Đã thêm", editCat ? "Danh mục đã cập nhật" : "Danh mục mới đã được thêm");
      setCatDialog(false);
      await fetchAll();
    } catch (err: any) {
      showAlert("error", "Lỗi", err.message);
    }
  };

  const toggleCatActive = async (id: string, active: boolean) => {
    try {
      const { error } = await supabase.from("categories").update({ is_active: active }).eq("id", id);
      if (error) throw error;
      await fetchAll();
    } catch (err: any) {
      showAlert("error", "Lỗi", err.message);
    }
  };

  const deleteCategory = async (id: string) => {
    if (!confirm("Xóa danh mục này?")) return;
    try {
      const { error } = await supabase.from("categories").delete().eq("id", id);
      if (error) throw error;
      showAlert("success", "Đã xóa", "Danh mục đã được xóa");
      await fetchAll();
    } catch (err: any) {
      showAlert("error", "Lỗi", err.message);
    }
  };

  // ========== SERVICE CRUD ==========
  const openSvcDialog = (svc?: any) => {
    setEditSvc(svc || null);
    setSvcForm(svc ? serviceToForm(svc) : defaultServiceForm);
    setSvcDialog(true);
  };

  const saveSvc = async () => {
    if (!svcForm.name?.trim()) {
      showAlert("error", "Lỗi", "Tên dịch vụ không được trống");
      return;
    }

    const payload = formToPayload(svcForm);
    try {
      const { error } = editSvc
        ? await supabase.from("services").update(payload).eq("id", editSvc.id)
        : await supabase.from("services").insert(payload);
      if (error) throw error;
      showAlert("success", editSvc ? "Đã cập nhật" : "Đã thêm", editSvc ? "Dịch vụ đã cập nhật" : "Dịch vụ mới đã được thêm");
      setSvcDialog(false);
      await fetchAll();
    } catch (err: any) {
      showAlert("error", "Lỗi", err.message);
    }
  };

  const toggleSvcActive = async (id: string, active: boolean) => {
    try {
      const { error } = await supabase.from("services").update({ is_active: active }).eq("id", id);
      if (error) throw error;
      await fetchAll();
    } catch (err: any) {
      showAlert("error", "Lỗi", err.message);
    }
  };

  const deleteSvc = async (id: string) => {
    if (!confirm("Xóa dịch vụ này?")) return;
    try {
      const { error } = await supabase.from("services").delete().eq("id", id);
      if (error) throw error;
      showAlert("success", "Đã xóa", "Dịch vụ đã được xóa");
      await fetchAll();
    } catch (err: any) {
      showAlert("error", "Lỗi", err.message);
    }
  };

  // ========== BATCH OPERATIONS ==========
  const batchDeleteServices = async () => {
    if (selectedSvcIds.size === 0) {
      showAlert("warning", "Thông báo", "Chọn ít nhất 1 dịch vụ");
      return;
    }
    if (!confirm(`Xóa ${selectedSvcIds.size} dịch vụ?`)) return;
    await bulkDelete("services", selectedSvcIds, "dịch vụ");
  };

  // ========== IMPORT/EXPORT ==========
  const importServices = async () => {
    if (!csvText?.trim()) {
      showAlert("error", "Lỗi", "Dữ liệu CSV trống");
      return;
    }
    setImporting(true);
    try {
      const lines = csvText.trim().split("\n").filter(l => l?.trim());
      const header = (lines[0] || "").split(",").map(h => h.trim());
      let imported = 0;
      for (let i = 1; i < lines.length; i++) {
        const values = (lines[i] || "").split(",").map(v => v.trim());
        const svc: any = {};
        header.forEach((h, idx) => {
          svc[h] = values[idx];
        });
        const { error } = await supabase.from("services").insert({
          name: svc.name || `Service ${i}`,
          category_id: svc.category_id || null,
          price_per_1000: parseFloat(svc.price_per_1000) || 0,
          cost_price: parseFloat(svc.cost_price) || 0,
          min_quantity: parseInt(svc.min_quantity) || 10,
          max_quantity: parseInt(svc.max_quantity) || 100000,
          description: svc.description || null,
          is_active: svc.is_active === "true" || svc.is_active === "1",
          order_mode: svc.order_mode || "auto",
          provider_id: svc.provider_id || null,
          provider_service_id: svc.provider_service_id || null,
        });
        if (!error) imported++;
      }
      showAlert("success", "Import thành công", `Đã import ${imported}/${Math.max(0, lines.length - 1)} dịch vụ`);
      setImportDialog(false);
      setCsvText("");
      await fetchAll();
    } catch (err: any) {
      showAlert("error", "Lỗi import", err.message);
    } finally {
      setImporting(false);
    }
  };

  const exportServices = () => {
    const filtered = getFilteredServices(); // Gọi đúng là function()
    if (!filtered?.length) {
      showAlert("warning", "Thông báo", "Không có dữ liệu để export");
      return;
    }
    const header = ["name", "category_id", "price_per_1000", "cost_price", "min_quantity", "max_quantity", "description", "is_active", "order_mode", "provider_id", "provider_service_id"];
    const rows = filtered.map(s => header.map(h => (s?.[h] === null || s?.[h] === undefined) ? "" : String(s[h])));
    const csv = [header, ...rows].map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", "services.csv");
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ========== FILTER & SEARCH ==========
  const getFilteredServices = useCallback(() => {
    if (!Array.isArray(services)) return [];
    let result = [...services];
    if (filterPlatform !== "all") {
      result = result.filter(s => s?.categories?.platform_id === filterPlatform);
    }
    if (filterCategory !== "all") {
      result = result.filter(s => s?.category_id === filterCategory);
    }
    if (search?.trim()) {
      const kw = search.toLowerCase();
      result = result.filter(s => (s?.name || "").toLowerCase().includes(kw) || (s?.description || "").toLowerCase().includes(kw));
    }
    return result.sort((a, b) => ((a?.sort_order) || 0) - ((b?.sort_order) || 0));
  }, [services, filterPlatform, filterCategory, search]);

  // ========== API IMPORT ==========
  const fetchApiServices = async (providerId: string) => {
    if (!providerId?.trim()) {
      showAlert("error", "Lỗi", "Vui lòng chọn nhà cung cấp");
      return;
    }
    setApiImportLoading(true);
    setApiImportServices([]);
    setApiImportSelected(new Set());
    try {
      const { data, error } = await supabase.functions.invoke("provider-sync", {
        body: { action: "list_services", provider_id: providerId },
      });
      if (error) throw error;
      setApiImportServices(Array.isArray(data?.services) ? data.services : []);
    } catch (err: any) {
      showAlert("error", "Lỗi", err.message);
    }
    setApiImportLoading(false);
  };

  const importApiServices = async () => {
    if ((apiImportSelected?.size || 0) === 0) {
      showAlert("warning", "Thông báo", "Chọn ít nhất 1 dịch vụ");
      return;
    }
    setApiImportSaving(true);
    const markup = parseFloat(apiImportMarkup) || 0;
    let imported = 0;
    try {
      for (const idx of Array.from(apiImportSelected || [])) {
        const svc = (apiImportServices || [])[idx];
        if (!svc) continue;
        const basePrice = parseFloat(svc.rate) || 0;
        const finalPrice = basePrice * (1 + markup / 100);
        const { error } = await supabase.from("services").insert({
          name: svc.name || `Service ${svc.service}`,
          category_id: apiImportCategory || null,
          price_per_1000: Math.round(finalPrice * 100) / 100,
          min_quantity: parseInt(svc.min) || 10,
          max_quantity: parseInt(svc.max) || 100000,
          provider_id: apiImportProvider,
          provider_service_id: String(svc.service),
          is_active: true,
          order_mode: "auto",
          description: svc.type ? `Loại: ${svc.type}` : null,
        });
        if (!error) imported++;
      }
      showAlert("success", "Import thành công", `Đã import ${imported}/${apiImportSelected?.size || 0} dịch vụ từ API`);
      setApiImportDialog(false);
      setApiImportServices([]);
      setApiImportSelected(new Set());
      await fetchAll();
    } catch (err: any) {
      showAlert("error", "Lỗi import", err.message);
    } finally {
      setApiImportSaving(false);
    }
  };

  // Render
  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-2"></div>
            <p className="text-muted-foreground">Đang tải...</p>
          </div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Quản lý Dịch vụ</h1>
            <p className="text-sm text-muted-foreground">Quản lý nền tảng, danh mục và dịch vụ SMM Panel</p>
          </div>
          <Button onClick={fetchAll} variant="outline" size="sm" disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? "animate-spin" : ""}`} /> Tải lại
          </Button>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="platforms">Nền tảng ({platforms?.length || 0})</TabsTrigger>
            <TabsTrigger value="categories">Danh mục ({categories?.length || 0})</TabsTrigger>
            <TabsTrigger value="services">Dịch vụ ({services?.length || 0})</TabsTrigger>
          </TabsList>

          {/* PLATFORMS TAB */}
          <TabsContent value="platforms" className="space-y-4">
            <div className="flex gap-2">
              <Button onClick={() => openPlatDialog()} size="sm">
                <Plus className="h-4 w-4 mr-1" /> Thêm Nền tảng
              </Button>
            </div>
            {(platforms?.length || 0) > 0 ? (
              <div className="border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tên</TableHead>
                      <TableHead>Icon</TableHead>
                      <TableHead>Mô tả</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Hành động</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(platforms || []).map(p => (
                      <TableRow key={p?.id}>
                        <TableCell className="font-medium">{p?.name}</TableCell>
                        <TableCell>{p?.icon}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{p?.description}</TableCell>
                        <TableCell>
                          <Switch checked={p?.is_active ?? false} onCheckedChange={v => togglePlatActive(p?.id, v)} />
                        </TableCell>
                        <TableCell className="text-right space-x-1">
                          <Button variant="ghost" size="sm" onClick={() => openPlatDialog(p)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" className="text-destructive" onClick={() => deletePlatform(p?.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <Card><CardContent className="pt-6 text-center text-muted-foreground">Chưa có nền tảng nào</CardContent></Card>
            )}
          </TabsContent>

          {/* CATEGORIES TAB */}
          <TabsContent value="categories" className="space-y-4">
            <div className="flex gap-2">
              <Button onClick={() => openCatDialog()} size="sm">
                <Plus className="h-4 w-4 mr-1" /> Thêm Danh mục
              </Button>
            </div>
            {(categories?.length || 0) > 0 ? (
              <div className="border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tên</TableHead>
                      <TableHead>Nền tảng</TableHead>
                      <TableHead>Icon</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Hành động</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(categories || []).map(c => (
                      <TableRow key={c?.id}>
                        <TableCell className="font-medium">{c?.name}</TableCell>
                        <TableCell>{c?.platforms?.name || "—"}</TableCell>
                        <TableCell>{c?.icon}</TableCell>
                        <TableCell>
                          <Switch checked={c?.is_active ?? false} onCheckedChange={v => toggleCatActive(c?.id, v)} />
                        </TableCell>
                        <TableCell className="text-right space-x-1">
                          <Button variant="ghost" size="sm" onClick={() => openCatDialog(c)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" className="text-destructive" onClick={() => deleteCategory(c?.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <Card><CardContent className="pt-6 text-center text-muted-foreground">Chưa có danh mục nào</CardContent></Card>
            )}
          </TabsContent>

          {/* SERVICES TAB */}
          <TabsContent value="services" className="space-y-4">
            {/* BUG FIX: getFilteredServices là function, phải gọi () để lấy array */}
            {(() => {
              const filteredServices = getFilteredServices();
              const allSelected = filteredServices.length > 0 && selectedSvcIds.size === filteredServices.length;
              return (
                <>
                  <div className="flex gap-2 flex-wrap items-end">
                    <div className="flex-1 min-w-xs">
                      <Label className="text-xs">Tìm dịch vụ</Label>
                      <Input placeholder="Tên hoặc mô tả..." value={search} onChange={e => setSearch(e.target.value)} />
                    </div>
                    <div className="min-w-xs">
                      <Label className="text-xs">Nền tảng</Label>
                      <Select value={filterPlatform} onValueChange={setFilterPlatform}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Tất cả</SelectItem>
                          {(platforms || []).map(p => <SelectItem key={p?.id} value={p?.id}>{p?.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="min-w-xs">
                      <Label className="text-xs">Danh mục</Label>
                      <Select value={filterCategory} onValueChange={setFilterCategory}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Tất cả</SelectItem>
                          {(categories || []).map(c => <SelectItem key={c?.id} value={c?.id}>{c?.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <Button onClick={() => openSvcDialog()} size="sm">
                      <Plus className="h-4 w-4 mr-1" /> Thêm
                    </Button>
                    <Button onClick={exportServices} variant="outline" size="sm">
                      <Download className="h-4 w-4 mr-1" /> Export
                    </Button>
                    <Button onClick={() => setImportDialog(true)} variant="outline" size="sm">
                      <Upload className="h-4 w-4 mr-1" /> Import
                    </Button>
                  </div>

                  {filteredServices.length > 0 ? (
                    <div className="border rounded-lg overflow-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-12">
                              <Checkbox
                                checked={allSelected}
                                onCheckedChange={() => {
                                  if (allSelected) {
                                    setSelectedSvcIds(new Set());
                                  } else {
                                    setSelectedSvcIds(new Set(filteredServices.map(s => s?.id).filter(Boolean)));
                                  }
                                }}
                              />
                            </TableHead>
                            <TableHead>Tên dịch vụ</TableHead>
                            <TableHead>Giá /1000</TableHead>
                            <TableHead>Min-Max</TableHead>
                            <TableHead>Danh mục</TableHead>
                            <TableHead>NCC</TableHead>
                            <TableHead>Trạng thái</TableHead>
                            <TableHead className="text-right">Hành động</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredServices.map((s, idx) => (
                            <TableRow key={s?.id}>
                              <TableCell>
                                <Checkbox
                                  checked={selectedSvcIds?.has(s?.id) || false}
                                  onCheckedChange={() => setSelectedSvcIds(toggleSet(selectedSvcIds, s?.id))}
                                />
                              </TableCell>
                              <TableCell className="font-medium max-w-xs truncate">{s?.name}</TableCell>
                              <TableCell className="whitespace-nowrap">{formatVND(s?.price_per_1000)}</TableCell>
                              <TableCell className="text-sm text-muted-foreground">{s?.min_quantity} - {s?.max_quantity}</TableCell>
                              <TableCell>{s?.categories?.name || "—"}</TableCell>
                              <TableCell>{s?.api_providers?.name || "Manual"}</TableCell>
                              <TableCell>
                                <Switch checked={s?.is_active ?? false} onCheckedChange={v => toggleSvcActive(s?.id, v)} />
                              </TableCell>
                              <TableCell className="text-right space-x-1">
                                <Button variant="ghost" size="sm" onClick={() => openSvcDialog(s)}>
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="sm" onClick={() => { setServersSvc(s); setServersDialog(true); }}>
                                  <Server className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="sm" className="text-destructive" onClick={() => deleteSvc(s?.id)}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  ) : (
                    <Card><CardContent className="pt-6 text-center text-muted-foreground">Không có dịch vụ nào phù hợp</CardContent></Card>
                  )}
                </>
              );
            })()}

          {(selectedSvcIds?.size || 0) > 0 && (
              <div className="flex gap-2 p-3 bg-muted rounded items-center">
                <span className="text-sm font-medium">{selectedSvcIds?.size} dịch vụ đã chọn</span>
                <Button size="sm" variant="destructive" onClick={batchDeleteServices}>
                  <Trash2 className="h-4 w-4 mr-1" /> Xóa
                </Button>
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Service Dialog — bọc trong Dialog, truyền đúng props theo interface ServiceForm */}
        <Dialog open={svcDialog} onOpenChange={setSvcDialog}>
          <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editSvc ? "Sửa Dịch vụ" : "Thêm Dịch vụ mới"}</DialogTitle>
              <DialogDescription>Cấu hình thông tin chi tiết dịch vụ SMM</DialogDescription>
            </DialogHeader>
            <ServiceForm
              form={svcForm}
              onChange={setSvcForm}
              categories={categories || []}
              providers={providers || []}
              platforms={platforms || []}
              ranks={ranks || []}
              isEdit={!!editSvc}
            />
            <DialogFooter className="mt-4">
              <Button variant="outline" onClick={() => setSvcDialog(false)}>Huỷ</Button>
              <Button onClick={saveSvc}>
                {editSvc ? "Cập nhật" : "Thêm dịch vụ"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Platform Dialog */}
        <Dialog open={platDialog} onOpenChange={setPlatDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editPlat ? "Sửa Nền tảng" : "Thêm Nền tảng"}</DialogTitle>
              <DialogDescription>Quản lý các nền tảng mạng xã hội</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Tên nền tảng <span className="text-red-500">*</span></Label>
                <Input value={platForm.name} onChange={e => setPlatForm({ ...platForm, name: e.target.value })} placeholder="VD: Facebook, Instagram..." />
              </div>
              <div>
                <Label>Icon (URL hoặc tên icon)</Label>
                <Input value={platForm.icon} onChange={e => setPlatForm({ ...platForm, icon: e.target.value })} placeholder="facebook" />
              </div>
              <div>
                <Label>Mô tả</Label>
                <Textarea value={platForm.description} onChange={e => setPlatForm({ ...platForm, description: e.target.value })} placeholder="Mô tả ngắn..." rows={3} />
              </div>
              <div className="flex items-center space-x-2">
                <Switch checked={platForm.is_active} onCheckedChange={v => setPlatForm({ ...platForm, is_active: v })} />
                <Label>Kích hoạt</Label>
              </div>
              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <Label className="text-sm font-medium">Tự động lấy Link / UID</Label>
                  <p className="text-xs text-muted-foreground">Bật để hiển thị nút lấy UID / chuyển link khi user đặt hàng nền tảng này.</p>
                </div>
                <Switch checked={platForm.auto_getlink} onCheckedChange={v => setPlatForm({ ...platForm, auto_getlink: v })} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setPlatDialog(false)}>Huỷ</Button>
              <Button onClick={savePlat}>Lưu</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Category Dialog */}
        <Dialog open={catDialog} onOpenChange={setCatDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editCat ? "Sửa Danh mục" : "Thêm Danh mục"}</DialogTitle>
              <DialogDescription>Quản lý danh mục dịch vụ</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Tên danh mục <span className="text-red-500">*</span></Label>
                <Input value={catForm.name} onChange={e => setCatForm({ ...catForm, name: e.target.value })} placeholder="VD: Like, Comment..." />
              </div>
              <div>
                <Label>Nền tảng <span className="text-red-500">*</span></Label>
                <Select value={catForm.platform_id} onValueChange={v => setCatForm({ ...catForm, platform_id: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(platforms || []).map(p => <SelectItem key={p?.id} value={p?.id}>{p?.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Icon</Label>
                <Input value={catForm.icon} onChange={e => setCatForm({ ...catForm, icon: e.target.value })} placeholder="heart" />
              </div>
              <div className="flex items-center space-x-2">
                <Switch checked={catForm.is_active} onCheckedChange={v => setCatForm({ ...catForm, is_active: v })} />
                <Label>Kích hoạt</Label>
              </div>
              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <Label className="text-sm font-medium">Bật đặt hàng số lượng lớn (Bulk Order)</Label>
                  <p className="text-xs text-muted-foreground">Cho phép user dán nhiều link cùng lúc trong danh mục này.</p>
                </div>
                <Switch checked={catForm.enable_bulk_order} onCheckedChange={v => setCatForm({ ...catForm, enable_bulk_order: v })} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCatDialog(false)}>Huỷ</Button>
              <Button onClick={saveCat}>Lưu</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Servers Dialog */}
        <ServiceServersDialog
          open={serversDialog}
          onOpenChange={setServersDialog}
          service={serversSvc}
          providers={providers || []}
          onChanged={fetchAll}
        />

        {/* Import Dialog */}
        <Dialog open={importDialog} onOpenChange={setImportDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Import Dịch vụ</DialogTitle>
              <DialogDescription>Nhập dữ liệu CSV để thêm nhiều dịch vụ cùng lúc</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="text-sm bg-muted p-2 rounded">
                Header: name,price_per_1000,cost_price,min_quantity,max_quantity,category_id,provider_id,provider_service_id,description
              </div>
              <Textarea
                placeholder="name,price_per_1000,min_quantity,max_quantity,category_id,..."
                value={csvText}
                onChange={e => setCsvText(e.target.value)}
                className="font-mono text-sm"
                rows={10}
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setImportDialog(false)}>Huỷ</Button>
              <Button onClick={importServices} disabled={importing}>
                {importing ? "Đang import..." : "Import"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Sweet Alert */}
        <SweetAlert open={sweetAlert.open} type={sweetAlert.type} title={sweetAlert.title} description={sweetAlert.description} onClose={() => setSweetAlert({ ...sweetAlert, open: false })} />
      </div>
    </AdminLayout>
  );
}
