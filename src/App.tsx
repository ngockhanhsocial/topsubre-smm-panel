import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import AdminRoute from "@/components/AdminRoute";
import SeasonalEffects from "./components/SeasonalEffects";
import SiteSettingsProvider from "./components/SiteSettingsProvider";
import MaintenanceGuard from "./components/MaintenanceGuard";
import DynamicSeoHead from "./components/DynamicSeoHead";
import CommandPalette from "./components/CommandPalette";
import { Suspense, lazy } from "react";
import { Loader2 } from "lucide-react";
import ErrorBoundary from "@/components/ErrorBoundary";

// Lazy load all pages
const Index = lazy(() => import("./pages/Index"));
const Auth = lazy(() => import("./pages/Auth"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Services = lazy(() => import("./pages/Services"));
const Statistics = lazy(() => import("./pages/Statistics"));
const Deposit = lazy(() => import("./pages/Deposit"));
const Tickets = lazy(() => import("./pages/Tickets"));
const Account = lazy(() => import("./pages/Account"));
const ApiDocs = lazy(() => import("./pages/ApiDocs"));
const Tools = lazy(() => import("./pages/Tools"));
const Support = lazy(() => import("./pages/Support"));
const ActivityLog = lazy(() => import("./pages/ActivityLog"));
const Pricing = lazy(() => import("./pages/Pricing"));
const Referral = lazy(() => import("./pages/Referral"));
const Favorites = lazy(() => import("./pages/Favorites"));
const StatusPage = lazy(() => import("./pages/StatusPage"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Orders = lazy(() => import("./pages/Orders"));
const LoyaltyPoints = lazy(() => import("./pages/LoyaltyPoints"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
// Admin pages
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));
const AdminServices = lazy(() => import("./pages/admin/AdminServices"));
const AdminOrders = lazy(() => import("./pages/admin/AdminOrders"));
const AdminTickets = lazy(() => import("./pages/admin/AdminTickets"));
const AdminSettings = lazy(() => import("./pages/admin/AdminSettings"));
const AdminTransactions = lazy(() => import("./pages/admin/AdminTransactions"));
const AdminPromotions = lazy(() => import("./pages/admin/AdminPromotions"));
const AdminNotifications = lazy(() => import("./pages/admin/AdminNotifications"));
const AdminRanks = lazy(() => import("./pages/admin/AdminRanks"));
const AdminSupport = lazy(() => import("./pages/admin/AdminSupport"));
const AdminSecurity = lazy(() => import("./pages/admin/AdminSecurity"));
const AdminGiftCodes = lazy(() => import("./pages/admin/AdminGiftCodes"));
const AdminActivityLog = lazy(() => import("./pages/admin/AdminActivityLog"));
const AdminReferrals = lazy(() => import("./pages/admin/AdminReferrals"));
const AdminStatusPage = lazy(() => import("./pages/admin/AdminStatusPage"));
const AdminReports = lazy(() => import("./pages/admin/AdminReports"));
const AdminProviderStats = lazy(() => import("./pages/admin/AdminProviderStats"));
const AdminLoyalty = lazy(() => import("./pages/admin/AdminLoyalty"));
const AdminBlog = lazy(() => import("./pages/admin/AdminBlog"));
const AdminFlashSales = lazy(() => import("./pages/admin/AdminFlashSales"));
const AdminLandingPages = lazy(() => import("./pages/admin/AdminLandingPages"));
const AdminRoles = lazy(() => import("./pages/admin/AdminRoles"));
const AdminAuditLog = lazy(() => import("./pages/admin/AdminAuditLog"));
const AdminChangelog = lazy(() => import("./pages/admin/AdminChangelog"));
const LandingPage = lazy(() => import("./pages/LandingPage"));

const queryClient = new QueryClient();

function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Đang tải...</p>
      </div>
    </div>
  );
}

const App = () => (
  <ErrorBoundary>
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <SiteSettingsProvider />
          <SeasonalEffects />
          <DynamicSeoHead />
          <BrowserRouter>
            <CommandPalette />
            <MaintenanceGuard>
            <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/services" element={<ProtectedRoute><Services /></ProtectedRoute>} />
              <Route path="/mass-order" element={<Navigate to="/services" replace />} />
              <Route path="/statistics" element={<ProtectedRoute><Statistics /></ProtectedRoute>} />
              <Route path="/deposit" element={<ProtectedRoute><Deposit /></ProtectedRoute>} />
              <Route path="/tickets" element={<ProtectedRoute><Tickets /></ProtectedRoute>} />
              <Route path="/account" element={<ProtectedRoute><Account /></ProtectedRoute>} />
              <Route path="/api-docs" element={<ProtectedRoute><ApiDocs /></ProtectedRoute>} />
              <Route path="/support" element={<ProtectedRoute><Support /></ProtectedRoute>} />
              <Route path="/tools" element={<ProtectedRoute><Tools /></ProtectedRoute>} />
              <Route path="/activity-log" element={<ProtectedRoute><ActivityLog /></ProtectedRoute>} />
              <Route path="/pricing" element={<ProtectedRoute><Pricing /></ProtectedRoute>} />
              <Route path="/referral" element={<ProtectedRoute><Referral /></ProtectedRoute>} />
              <Route path="/favorites" element={<ProtectedRoute><Favorites /></ProtectedRoute>} />
              <Route path="/status" element={<StatusPage />} />
              <Route path="/loyalty" element={<ProtectedRoute><LoyaltyPoints /></ProtectedRoute>} />
              <Route path="/blog" element={<Blog />} />
              <Route path="/blog/:slug" element={<BlogPost />} />
              {/* Admin routes */}
              <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
              <Route path="/admin/users" element={<AdminRoute><AdminUsers /></AdminRoute>} />
              <Route path="/admin/services" element={<AdminRoute><AdminServices /></AdminRoute>} />
              <Route path="/admin/orders" element={<AdminRoute><AdminOrders /></AdminRoute>} />
              <Route path="/admin/tickets" element={<AdminRoute><AdminTickets /></AdminRoute>} />
              <Route path="/admin/transactions" element={<AdminRoute><AdminTransactions /></AdminRoute>} />
              <Route path="/admin/promotions" element={<AdminRoute><AdminPromotions /></AdminRoute>} />
              <Route path="/admin/notifications" element={<AdminRoute><AdminNotifications /></AdminRoute>} />
              <Route path="/admin/ranks" element={<AdminRoute><AdminRanks /></AdminRoute>} />
              <Route path="/admin/support" element={<AdminRoute><AdminSupport /></AdminRoute>} />
              <Route path="/admin/security" element={<AdminRoute><AdminSecurity /></AdminRoute>} />
              <Route path="/admin/gift-codes" element={<AdminRoute><AdminGiftCodes /></AdminRoute>} />
              <Route path="/admin/activity-log" element={<AdminRoute><AdminActivityLog /></AdminRoute>} />
              <Route path="/admin/referrals" element={<AdminRoute><AdminReferrals /></AdminRoute>} />
              <Route path="/admin/status-page" element={<AdminRoute><AdminStatusPage /></AdminRoute>} />
              <Route path="/admin/settings" element={<AdminRoute><AdminSettings /></AdminRoute>} />
              <Route path="/admin/reports" element={<AdminRoute><AdminReports /></AdminRoute>} />
              <Route path="/admin/provider-stats" element={<AdminRoute><AdminProviderStats /></AdminRoute>} />
              <Route path="/admin/loyalty" element={<AdminRoute><AdminLoyalty /></AdminRoute>} />
              <Route path="/admin/blog" element={<AdminRoute><AdminBlog /></AdminRoute>} />
              <Route path="/admin/flash-sales" element={<AdminRoute><AdminFlashSales /></AdminRoute>} />
              <Route path="/admin/landing-pages" element={<AdminRoute><AdminLandingPages /></AdminRoute>} />
              <Route path="/admin/roles" element={<AdminRoute><AdminRoles /></AdminRoute>} />
              <Route path="/admin/audit-log" element={<AdminRoute><AdminAuditLog /></AdminRoute>} />
              <Route path="/admin/changelog" element={<AdminRoute><AdminChangelog /></AdminRoute>} />
              <Route path="/dich-vu/:slug" element={<LandingPage />} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
            </Suspense>
            </MaintenanceGuard>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </ThemeProvider>
  </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
