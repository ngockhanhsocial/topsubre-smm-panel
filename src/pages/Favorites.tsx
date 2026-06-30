import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Heart, ShoppingCart, Trash2 } from "lucide-react";

const formatPrice = (p: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(p);

export default function Favorites() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: favorites = [], isLoading } = useQuery({
    queryKey: ["favorites-full", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("favorites")
        .select("*, services(id, name, price_per_1000, min_quantity, max_quantity, categories(name, platforms(name)))")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      return data || [];
    },
    enabled: !!user,
  });

  const removeFavorite = async (id: string) => {
    await supabase.from("favorites").delete().eq("id", id);
    queryClient.invalidateQueries({ queryKey: ["favorites-full", user?.id] });
    queryClient.invalidateQueries({ queryKey: ["favorites", user?.id] });
    toast({ title: "Đã xóa khỏi yêu thích" });
  };

  const orderService = (svc: any) => {
    navigate(`/services?service=${svc.id}`);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-4xl">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-red-500/10 flex items-center justify-center">
            <Heart className="h-5 w-5 text-red-500" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">Dịch vụ yêu thích</h1>
            <p className="text-sm text-muted-foreground">{favorites.length} dịch vụ đã lưu</p>
          </div>
        </div>

        {favorites.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <Heart className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p>Chưa có dịch vụ yêu thích nào</p>
              <p className="text-xs mt-1">Bấm ❤️ ở trang đơn hàng để lưu dịch vụ</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {favorites.map((fav: any) => {
              const svc = fav.services;
              if (!svc) return null;
              return (
                <Card key={fav.id} className="overflow-hidden hover:shadow-md transition-shadow">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-sm truncate">{svc.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {svc.categories?.platforms?.name && `${svc.categories.platforms.name} > `}
                          {svc.categories?.name || ""}
                        </p>
                      </div>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500 shrink-0" onClick={() => removeFavorite(fav.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <div className="flex items-center justify-between mt-3">
                      <div className="text-sm">
                        <span className="font-bold text-primary">{formatPrice(svc.price_per_1000)}</span>
                        <span className="text-xs text-muted-foreground"> / 1000</span>
                      </div>
                      <Button size="sm" className="gap-1" onClick={() => orderService(svc)}>
                        <ShoppingCart className="h-3.5 w-3.5" /> Đặt hàng
                      </Button>
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-2">
                      Min: {svc.min_quantity?.toLocaleString()} — Max: {svc.max_quantity?.toLocaleString()}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}