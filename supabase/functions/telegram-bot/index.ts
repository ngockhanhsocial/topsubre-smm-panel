import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders as sharedCors, getCallerUser } from "../_shared/auth.ts";

const corsHeaders = sharedCors;

const TELEGRAM_API = "https://api.telegram.org/bot";

// ===== TELEGRAM HELPERS =====
async function tgRequest(botToken: string, method: string, body: Record<string, unknown>) {
  const res = await fetch(`${TELEGRAM_API}${botToken}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function sendMessage(botToken: string, chatId: string, text: string, replyMarkup?: unknown) {
  return tgRequest(botToken, "sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
}

async function sendPhoto(botToken: string, chatId: string, photo: string, caption: string, replyMarkup?: unknown) {
  return tgRequest(botToken, "sendPhoto", {
    chat_id: chatId,
    photo,
    caption,
    parse_mode: "HTML",
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
}

async function answerCallback(botToken: string, callbackId: string, text?: string) {
  return tgRequest(botToken, "answerCallbackQuery", {
    callback_query_id: callbackId,
    text: text || "",
  });
}

async function editMessage(botToken: string, chatId: string, msgId: number, text: string, replyMarkup?: unknown) {
  return tgRequest(botToken, "editMessageText", {
    chat_id: chatId,
    message_id: msgId,
    text,
    parse_mode: "HTML",
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
}

// ===== INLINE KEYBOARDS =====
const mainMenuKeyboard = {
  inline_keyboard: [
    [{ text: "📊 Thông tin tài khoản", callback_data: "menu_info" }, { text: "💰 Số dư", callback_data: "menu_balance" }],
    [{ text: "📦 Đơn hàng gần đây", callback_data: "menu_orders" }, { text: "🛒 Đặt đơn nhanh", callback_data: "menu_order_start" }],
    [{ text: "📋 Danh sách dịch vụ", callback_data: "menu_services" }, { text: "❓ Hỗ trợ AI", callback_data: "menu_ai_help" }],
    [{ text: "🔄 Làm mới menu", callback_data: "menu_refresh" }],
  ],
};

const backButton = { inline_keyboard: [[{ text: "⬅️ Quay lại menu", callback_data: "menu_main" }]] };

// ===== HELPERS =====
const formatVND = (n: number) => new Intl.NumberFormat("vi-VN").format(n);

async function getTemplate(supabase: any, key: string, defaultTemplate: string): Promise<string> {
  const { data } = await supabase.from("site_settings").select("value").eq("key", key).single();
  return data?.value || defaultTemplate;
}

async function isNotifyEnabled(supabase: any, key: string): Promise<boolean> {
  const { data } = await supabase.from("site_settings").select("value").eq("key", key).single();
  return data?.value !== "false";
}

function applyTemplate(template: string, vars: Record<string, string>): string {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    result = result.replaceAll(`{${key}}`, value);
  }
  return result;
}

async function isAdmin(supabase: any, chatId: string): Promise<boolean> {
  const { data: profile } = await supabase.from("profiles").select("user_id").eq("telegram_chat_id", chatId).single();
  if (!profile) return false;
  const { data } = await supabase.rpc("has_role", { _user_id: profile.user_id, _role: "admin" });
  return !!data;
}

async function getProfileByChatId(supabase: any, chatId: string) {
  const { data } = await supabase.from("profiles").select("*").eq("telegram_chat_id", chatId).single();
  return data;
}

// ===== AI HELPER =====
async function askAI(prompt: string, systemPrompt: string): Promise<string> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) return "⚠️ AI chưa được cấu hình.";
  
  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!res.ok) {
      if (res.status === 429) return "⚠️ Hệ thống AI đang bận, vui lòng thử lại sau.";
      if (res.status === 402) return "⚠️ Hết lượt AI, liên hệ admin.";
      return "⚠️ Lỗi kết nối AI.";
    }
    const data = await res.json();
    return data.choices?.[0]?.message?.content || "Không có phản hồi từ AI.";
  } catch {
    return "⚠️ Lỗi kết nối AI.";
  }
}

// ===== STATUS MAP =====
const statusMap: Record<string, string> = {
  pending: "⏳ Chờ xử lý", processing: "🔄 Đang xử lý", in_progress: "🔄 Đang xử lý",
  completed: "✅ Hoàn thành", partial: "⚠️ Hoàn thành một phần",
  cancelled: "❌ Đã hủy", canceled: "❌ Đã hủy", refunded: "💰 Đã hoàn tiền", error: "🚫 Lỗi",
};

// ===== CALLBACK QUERY HANDLERS =====
async function handleCallback(botToken: string, supabase: any, callback: any) {
  const chatId = String(callback.message.chat.id);
  const msgId = callback.message.message_id;
  const data = callback.data;
  const callbackId = callback.id;

  await answerCallback(botToken, callbackId);

  // Main menu
  if (data === "menu_main" || data === "menu_refresh") {
    const profile = await getProfileByChatId(supabase, chatId);
    const greeting = profile ? `Xin chào <b>${profile.username}</b>! 👋` : "Xin chào! 👋";
    await editMessage(botToken, chatId, msgId,
      `${greeting}\n\n🤖 <b>SMM Panel Bot</b>\nChọn chức năng bên dưới:`, mainMenuKeyboard);
    return;
  }

  // Account info
  if (data === "menu_info") {
    const profile = await getProfileByChatId(supabase, chatId);
    if (!profile) {
      await editMessage(botToken, chatId, msgId, "❌ Tài khoản chưa liên kết.", backButton);
      return;
    }
    // Get rank
    const { data: rankData } = await supabase.rpc("get_user_rank", { p_user_id: profile.user_id });
    const rank = rankData?.[0];
    const rankInfo = rank ? `\n🏅 Hạng: <b>${rank.rank_name}</b> (Giảm ${rank.rank_discount}%)` : "";
    
    await editMessage(botToken, chatId, msgId,
      `📊 <b>Thông tin tài khoản</b>\n\n👤 Username: <b>${profile.username}</b>\n💰 Số dư: <b>${formatVND(profile.balance)}₫</b>${rankInfo}\n📱 Điện thoại: ${profile.phone || "Chưa cập nhật"}\n🔗 Facebook: ${profile.facebook_url || "Chưa cập nhật"}`,
      backButton);
    return;
  }

  // Balance
  if (data === "menu_balance") {
    const profile = await getProfileByChatId(supabase, chatId);
    if (!profile) { await editMessage(botToken, chatId, msgId, "❌ Tài khoản chưa liên kết.", backButton); return; }
    
    // Recent transactions
    const { data: txns } = await supabase.from("transactions").select("*")
      .eq("user_id", profile.user_id).order("created_at", { ascending: false }).limit(5);
    
    let txnList = "";
    if (txns?.length) {
      txnList = "\n\n📜 <b>Giao dịch gần đây:</b>\n" + txns.map((t: any) => {
        const icon = t.type === "deposit" ? "💚" : t.type === "refund" ? "🔄" : "💸";
        const sign = t.type === "deposit" || t.type === "refund" ? "+" : "-";
        return `${icon} ${sign}${formatVND(t.amount)}₫ - ${t.description || t.type}`;
      }).join("\n");
    }
    
    await editMessage(botToken, chatId, msgId,
      `💰 <b>Số dư hiện tại</b>\n\n💵 <b>${formatVND(profile.balance)}₫</b>${txnList}`,
      { inline_keyboard: [
        [{ text: "💳 Nạp tiền", callback_data: "menu_deposit_info" }],
        [{ text: "⬅️ Quay lại menu", callback_data: "menu_main" }],
      ]});
    return;
  }

  // Deposit info
  if (data === "menu_deposit_info") {
    const profile = await getProfileByChatId(supabase, chatId);
    if (!profile) { await editMessage(botToken, chatId, msgId, "❌ Tài khoản chưa liên kết.", backButton); return; }
    
    const { data: banks } = await supabase.from("bank_accounts").select("*").eq("is_active", true).order("sort_order");
    let bankInfo = "💳 <b>Thông tin nạp tiền</b>\n\n";
    if (banks?.length) {
      banks.forEach((b: any) => {
        bankInfo += `🏦 <b>${b.bank_name}</b>\n📋 STK: <code>${b.account_number}</code>\n👤 Tên: ${b.account_name}\n📝 Nội dung CK: <code>${profile.deposit_content || profile.username}</code>\n\n`;
      });
    } else {
      bankInfo += "Chưa có thông tin ngân hàng.";
    }
    await editMessage(botToken, chatId, msgId, bankInfo, backButton);
    return;
  }

  // Recent orders
  if (data === "menu_orders") {
    const profile = await getProfileByChatId(supabase, chatId);
    if (!profile) { await editMessage(botToken, chatId, msgId, "❌ Tài khoản chưa liên kết.", backButton); return; }
    
    const { data: orders } = await supabase.from("orders").select("*, services(name)")
      .eq("user_id", profile.user_id).order("created_at", { ascending: false }).limit(5);
    
    if (!orders?.length) {
      await editMessage(botToken, chatId, msgId, "📦 Chưa có đơn hàng nào.", backButton);
      return;
    }
    
    let text = "📦 <b>Đơn hàng gần đây</b>\n\n";
    orders.forEach((o: any, i: number) => {
      text += `${i + 1}. <code>${o.id.substring(0, 8)}</code>\n   📋 ${(o.services as any)?.name || "N/A"}\n   💰 ${formatVND(o.charge)}₫ | ${statusMap[o.status] || o.status}\n\n`;
    });
    
    await editMessage(botToken, chatId, msgId, text, backButton);
    return;
  }

  // Start order flow
  if (data === "menu_order_start") {
    const profile = await getProfileByChatId(supabase, chatId);
    if (!profile) { await editMessage(botToken, chatId, msgId, "❌ Tài khoản chưa liên kết.", backButton); return; }
    
    // Get active platforms
    const { data: platforms } = await supabase.from("platforms").select("*").eq("is_active", true).order("sort_order").limit(8);
    
    if (!platforms?.length) {
      await editMessage(botToken, chatId, msgId, "🛒 Chưa có nền tảng nào.", backButton);
      return;
    }
    
    const buttons = platforms.map((p: any) => [{ text: `${p.icon || "📱"} ${p.name}`, callback_data: `order_platform_${p.id}` }]);
    buttons.push([{ text: "⬅️ Quay lại menu", callback_data: "menu_main" }]);
    
    await editMessage(botToken, chatId, msgId,
      "🛒 <b>Đặt đơn nhanh</b>\n\nChọn nền tảng:", { inline_keyboard: buttons });
    return;
  }

  // Select platform → show categories
  if (data.startsWith("order_platform_")) {
    const platformId = data.replace("order_platform_", "");
    const { data: categories } = await supabase.from("categories").select("*")
      .eq("platform_id", platformId).eq("is_active", true).order("sort_order").limit(10);
    
    if (!categories?.length) {
      await editMessage(botToken, chatId, msgId, "📁 Chưa có nhóm dịch vụ nào.", backButton);
      return;
    }
    
    const buttons = categories.map((c: any) => [{ text: `${c.icon || "📁"} ${c.name}`, callback_data: `order_cat_${c.id}` }]);
    buttons.push([{ text: "⬅️ Quay lại", callback_data: "menu_order_start" }]);
    
    await editMessage(botToken, chatId, msgId,
      "📁 <b>Chọn nhóm dịch vụ:</b>", { inline_keyboard: buttons });
    return;
  }

  // Select category → show services
  if (data.startsWith("order_cat_")) {
    const catId = data.replace("order_cat_", "");
    const { data: services } = await supabase.from("services").select("*")
      .eq("category_id", catId).eq("is_active", true).order("sort_order").limit(8);
    
    if (!services?.length) {
      await editMessage(botToken, chatId, msgId, "🔧 Chưa có dịch vụ nào.", backButton);
      return;
    }
    
    let text = "🔧 <b>Chọn dịch vụ:</b>\n\n";
    services.forEach((s: any, i: number) => {
      text += `${i + 1}. ${s.name}\n   💰 ${formatVND(s.price_per_1000)}₫/1000 | Min: ${s.min_quantity} | Max: ${formatVND(s.max_quantity)}\n\n`;
    });
    
    const buttons = services.map((s: any, i: number) => [{ text: `${i + 1}. Chọn`, callback_data: `order_svc_${s.id}` }]);
    buttons.push([{ text: "⬅️ Quay lại", callback_data: "menu_order_start" }]);
    
    await editMessage(botToken, chatId, msgId, text, { inline_keyboard: buttons });
    return;
  }

  // Select service → ask for link
  if (data.startsWith("order_svc_")) {
    const svcId = data.replace("order_svc_", "");
    const { data: svc } = await supabase.from("services").select("*").eq("id", svcId).single();
    if (!svc) { await editMessage(botToken, chatId, msgId, "❌ Dịch vụ không tồn tại.", backButton); return; }
    
    // Store pending order in a simple way using chat state
    await supabase.from("site_settings").upsert({
      key: `tg_order_state_${chatId}`,
      value: JSON.stringify({ step: "awaiting_link", service_id: svcId, service_name: svc.name, price: svc.price_per_1000, min: svc.min_quantity, max: svc.max_quantity }),
    });
    
    await editMessage(botToken, chatId, msgId,
      `🛒 <b>Đặt đơn: ${svc.name}</b>\n\n💰 Giá: ${formatVND(svc.price_per_1000)}₫/1000\n📊 Min: ${svc.min_quantity} | Max: ${formatVND(svc.max_quantity)}\n\n📎 <b>Gửi link bài viết/trang cần tăng:</b>`,
      { inline_keyboard: [[{ text: "❌ Hủy", callback_data: "menu_main" }]] });
    return;
  }

  // Services list
  if (data === "menu_services") {
    const { data: platforms } = await supabase.from("platforms").select("*").eq("is_active", true).order("sort_order").limit(10);
    
    if (!platforms?.length) {
      await editMessage(botToken, chatId, msgId, "📋 Chưa có dịch vụ nào.", backButton);
      return;
    }
    
    let text = "📋 <b>Danh sách nền tảng</b>\n\n";
    platforms.forEach((p: any, i: number) => {
      text += `${i + 1}. ${p.icon || "📱"} <b>${p.name}</b>\n`;
    });
    text += "\n<i>Chọn nền tảng để xem chi tiết dịch vụ:</i>";
    
    const buttons = platforms.map((p: any) => [{ text: `${p.icon || "📱"} ${p.name}`, callback_data: `svc_list_${p.id}` }]);
    buttons.push([{ text: "⬅️ Quay lại menu", callback_data: "menu_main" }]);
    
    await editMessage(botToken, chatId, msgId, text, { inline_keyboard: buttons });
    return;
  }

  // View services by platform
  if (data.startsWith("svc_list_")) {
    const platformId = data.replace("svc_list_", "");
    const { data: cats } = await supabase.from("categories").select("*, services(*)")
      .eq("platform_id", platformId).eq("is_active", true).order("sort_order");
    
    let text = "📋 <b>Danh sách dịch vụ</b>\n\n";
    let count = 0;
    (cats || []).forEach((c: any) => {
      const activeSvcs = (c.services || []).filter((s: any) => s.is_active);
      if (activeSvcs.length) {
        text += `📁 <b>${c.name}</b>\n`;
        activeSvcs.forEach((s: any) => {
          text += `  • ${s.name} — ${formatVND(s.price_per_1000)}₫/1000\n`;
          count++;
        });
        text += "\n";
      }
    });
    if (!count) text += "Chưa có dịch vụ.";
    
    await editMessage(botToken, chatId, msgId, text,
      { inline_keyboard: [[{ text: "⬅️ Quay lại", callback_data: "menu_services" }]] });
    return;
  }

  // AI Help
  if (data === "menu_ai_help") {
    await editMessage(botToken, chatId, msgId,
      "🤖 <b>Hỗ trợ AI</b>\n\nHãy gửi câu hỏi của bạn, AI sẽ trả lời ngay!\n\nVí dụ:\n• <i>Cách tăng like Facebook?</i>\n• <i>Dịch vụ nào rẻ nhất?</i>\n• <i>Hướng dẫn nạp tiền</i>",
      { inline_keyboard: [[{ text: "⬅️ Quay lại menu", callback_data: "menu_main" }]] });
    return;
  }

  // Admin: Stats quick view
  if (data === "admin_stats") {
    if (!(await isAdmin(supabase, chatId))) {
      await editMessage(botToken, chatId, msgId, "⛔ Không có quyền truy cập.", backButton);
      return;
    }
    const today = new Date().toISOString().split("T")[0];
    const { count: todayOrders } = await supabase.from("orders").select("*", { count: "exact", head: true }).gte("created_at", today);
    const { data: todayRevenue } = await supabase.from("orders").select("charge").gte("created_at", today);
    const { count: totalUsers } = await supabase.from("profiles").select("*", { count: "exact", head: true });
    const { count: pendingTickets } = await supabase.from("tickets").select("*", { count: "exact", head: true }).eq("status", "open");
    const revenue = (todayRevenue || []).reduce((s: number, o: any) => s + Number(o.charge), 0);
    
    await editMessage(botToken, chatId, msgId,
      `📊 <b>Thống kê nhanh</b>\n\n📅 Hôm nay:\n📦 Đơn hàng: <b>${todayOrders || 0}</b>\n💰 Doanh thu: <b>${formatVND(revenue)}₫</b>\n\n📈 Tổng quan:\n👥 Tổng user: <b>${totalUsers || 0}</b>\n🎫 Ticket đang mở: <b>${pendingTickets || 0}</b>`,
      { inline_keyboard: [[{ text: "⬅️ Quay lại", callback_data: "menu_main" }]] });
    return;
  }
}

// ===== HANDLE TEXT MESSAGES =====
async function handleTextMessage(botToken: string, supabase: any, message: any) {
  const chatId = String(message.chat.id);
  const text = (message.text || "").trim();

  // /start with token
  if (text.startsWith("/start ")) {
    const token = text.replace("/start ", "").trim();
    const { data: profile } = await supabase.from("profiles").select("user_id, username").eq("user_id", token).single();
    if (profile) {
      await supabase.from("profiles").update({ telegram_chat_id: chatId, telegram_notifications: true }).eq("user_id", profile.user_id);
      await sendMessage(botToken, chatId,
        `✅ <b>Liên kết thành công!</b>\n\nTài khoản: <b>${profile.username}</b>\nBạn sẽ nhận thông báo từ hệ thống qua Telegram.\n\nChọn chức năng bên dưới:`,
        mainMenuKeyboard);
    } else {
      await sendMessage(botToken, chatId, "❌ Token không hợp lệ. Vui lòng lấy link liên kết từ trang Tài khoản.");
    }
    return;
  }

  // /start without token → show main menu
  if (text === "/start") {
    const profile = await getProfileByChatId(supabase, chatId);
    const greeting = profile ? `Xin chào <b>${profile.username}</b>! 👋` : "Xin chào! 👋\nVui lòng liên kết tài khoản từ trang web.";
    await sendMessage(botToken, chatId, `${greeting}\n\n🤖 <b>SMM Panel Bot</b>\nChọn chức năng:`, mainMenuKeyboard);
    return;
  }

  // /menu
  if (text === "/menu") {
    await sendMessage(botToken, chatId, "🤖 <b>Menu chính</b>\nChọn chức năng:", mainMenuKeyboard);
    return;
  }

  // /info
  if (text === "/info") {
    const profile = await getProfileByChatId(supabase, chatId);
    if (profile) {
      await sendMessage(botToken, chatId,
        `📊 <b>Thông tin tài khoản</b>\n\n👤 Username: <b>${profile.username}</b>\n💰 Số dư: <b>${formatVND(profile.balance)}₫</b>`,
        backButton);
    } else {
      await sendMessage(botToken, chatId, "❌ Tài khoản chưa được liên kết.");
    }
    return;
  }

  // Admin commands
  if (text === "/stats") {
    if (!(await isAdmin(supabase, chatId))) { await sendMessage(botToken, chatId, "⛔ Không có quyền."); return; }
    const today = new Date().toISOString().split("T")[0];
    const { count: todayOrders } = await supabase.from("orders").select("*", { count: "exact", head: true }).gte("created_at", today);
    const { data: todayRevenue } = await supabase.from("orders").select("charge").gte("created_at", today);
    const { count: totalUsers } = await supabase.from("profiles").select("*", { count: "exact", head: true });
    const revenue = (todayRevenue || []).reduce((s: number, o: any) => s + Number(o.charge), 0);
    await sendMessage(botToken, chatId,
      `📊 <b>Thống kê</b>\n📦 Đơn hôm nay: ${todayOrders || 0}\n💰 Doanh thu: ${formatVND(revenue)}₫\n👥 Tổng user: ${totalUsers || 0}`,
      { inline_keyboard: [[{ text: "🔄 Cập nhật", callback_data: "admin_stats" }]] });
    return;
  }

  // Check if user is in ordering flow
  const { data: stateData } = await supabase.from("site_settings").select("value").eq("key", `tg_order_state_${chatId}`).single();
  if (stateData?.value) {
    try {
      const state = JSON.parse(stateData.value);
      
      // Step: awaiting link
      if (state.step === "awaiting_link") {
        state.link = text;
        state.step = "awaiting_quantity";
        await supabase.from("site_settings").upsert({ key: `tg_order_state_${chatId}`, value: JSON.stringify(state) });
        await sendMessage(botToken, chatId,
          `📎 Link: <code>${text}</code>\n\n📊 <b>Nhập số lượng (${state.min} - ${formatVND(state.max)}):</b>`,
          { inline_keyboard: [
            [{ text: `⚡ ${state.min}`, callback_data: `order_qty_${state.min}` }, { text: `⚡ ${Math.min(1000, state.max)}`, callback_data: `order_qty_${Math.min(1000, state.max)}` }],
            [{ text: "❌ Hủy", callback_data: "menu_main" }],
          ]});
        return;
      }
      
      // Step: awaiting quantity
      if (state.step === "awaiting_quantity") {
        const qty = parseInt(text);
        if (isNaN(qty) || qty < state.min || qty > state.max) {
          await sendMessage(botToken, chatId, `❌ Số lượng phải từ ${state.min} đến ${formatVND(state.max)}.`);
          return;
        }
        const charge = (qty / 1000) * state.price;
        state.quantity = qty;
        state.charge = charge;
        state.step = "confirm";
        await supabase.from("site_settings").upsert({ key: `tg_order_state_${chatId}`, value: JSON.stringify(state) });
        
        await sendMessage(botToken, chatId,
          `🛒 <b>Xác nhận đơn hàng</b>\n\n📋 Dịch vụ: ${state.service_name}\n📎 Link: <code>${state.link}</code>\n📊 Số lượng: ${formatVND(qty)}\n💰 Giá: <b>${formatVND(Math.round(charge))}₫</b>\n\n✅ Xác nhận đặt đơn?`,
          { inline_keyboard: [
            [{ text: "✅ Xác nhận", callback_data: "order_confirm" }, { text: "❌ Hủy", callback_data: "order_cancel" }],
          ]});
        return;
      }
    } catch { /* ignore parse errors */ }
  }

  // AI chatbot - respond to any other text
  const profile = await getProfileByChatId(supabase, chatId);
  if (!profile) {
    await sendMessage(botToken, chatId,
      "👋 Vui lòng liên kết tài khoản trước.\n\nVào trang <b>Tài khoản</b> trên web → phần <b>Telegram</b> để lấy link liên kết.",
      mainMenuKeyboard);
    return;
  }

  // Get services for AI context
  const { data: allServices } = await supabase.from("services").select("name, price_per_1000, min_quantity, max_quantity")
    .eq("is_active", true).order("sort_order").limit(30);
  
  const servicesContext = (allServices || []).map((s: any) => `- ${s.name}: ${formatVND(s.price_per_1000)}₫/1000 (min: ${s.min_quantity}, max: ${formatVND(s.max_quantity)})`).join("\n");
  
  const aiResponse = await askAI(text,
    `Bạn là trợ lý AI của SMM Panel, hỗ trợ khách hàng về dịch vụ tăng tương tác mạng xã hội.
Trả lời ngắn gọn, thân thiện, bằng tiếng Việt. Dùng emoji phù hợp.
Không dùng markdown, chỉ dùng HTML tags: <b>, <i>, <code>.

Danh sách dịch vụ hiện có:
${servicesContext}

Số dư hiện tại của người dùng: ${formatVND(profile.balance)}₫
Username: ${profile.username}

Nếu hỏi về đặt đơn, hướng dẫn dùng nút "🛒 Đặt đơn nhanh" trong menu.
Nếu hỏi nạp tiền, hướng dẫn dùng nút "💰 Số dư" > "💳 Nạp tiền".`);
  
  await sendMessage(botToken, chatId, `🤖 ${aiResponse}`, backButton);
}

// ===== ORDER CONFIRM/CANCEL CALLBACKS =====
async function handleOrderCallbacks(botToken: string, supabase: any, chatId: string, msgId: number, data: string) {
  if (data === "order_cancel") {
    await supabase.from("site_settings").delete().eq("key", `tg_order_state_${chatId}`);
    await editMessage(botToken, chatId, msgId, "❌ Đã hủy đặt đơn.", mainMenuKeyboard);
    return true;
  }
  
  if (data === "order_confirm") {
    const { data: stateData } = await supabase.from("site_settings").select("value").eq("key", `tg_order_state_${chatId}`).single();
    if (!stateData?.value) { await editMessage(botToken, chatId, msgId, "❌ Phiên đặt đơn đã hết hạn.", mainMenuKeyboard); return true; }
    
    const state = JSON.parse(stateData.value);
    const profile = await getProfileByChatId(supabase, chatId);
    if (!profile) { await editMessage(botToken, chatId, msgId, "❌ Lỗi tài khoản.", mainMenuKeyboard); return true; }
    
    const charge = Math.round(state.charge);
    if (profile.balance < charge) {
      await editMessage(botToken, chatId, msgId,
        `❌ <b>Số dư không đủ!</b>\n\n💰 Số dư: ${formatVND(profile.balance)}₫\n💸 Cần: ${formatVND(charge)}₫\n\nVui lòng nạp thêm tiền.`,
        { inline_keyboard: [[{ text: "💳 Nạp tiền", callback_data: "menu_deposit_info" }, { text: "⬅️ Menu", callback_data: "menu_main" }]] });
      await supabase.from("site_settings").delete().eq("key", `tg_order_state_${chatId}`);
      return true;
    }
    
    // Create order
    const { error: orderError } = await supabase.from("orders").insert({
      user_id: profile.user_id,
      service_id: state.service_id,
      link: state.link,
      quantity: state.quantity,
      charge,
      status: "pending",
    });
    
    if (orderError) {
      await editMessage(botToken, chatId, msgId, `❌ Lỗi tạo đơn: ${orderError.message}`, backButton);
    } else {
      // Deduct balance
      await supabase.from("profiles").update({ balance: profile.balance - charge }).eq("user_id", profile.user_id);
      // Create transaction
      await supabase.from("transactions").insert({
        user_id: profile.user_id, type: "order", amount: charge,
        balance_before: profile.balance, balance_after: profile.balance - charge,
        description: `Đặt đơn qua Telegram: ${state.service_name}`, status: "completed",
      });
      
      await editMessage(botToken, chatId, msgId,
        `✅ <b>Đặt đơn thành công!</b>\n\n📋 ${state.service_name}\n📎 ${state.link}\n📊 SL: ${formatVND(state.quantity)}\n💰 Giá: ${formatVND(charge)}₫\n💵 Số dư còn: ${formatVND(profile.balance - charge)}₫`,
        mainMenuKeyboard);
    }
    
    await supabase.from("site_settings").delete().eq("key", `tg_order_state_${chatId}`);
    return true;
  }
  
  // Quick quantity buttons
  if (data.startsWith("order_qty_")) {
    const qty = parseInt(data.replace("order_qty_", ""));
    const { data: stateData } = await supabase.from("site_settings").select("value").eq("key", `tg_order_state_${chatId}`).single();
    if (!stateData?.value) return true;
    
    const state = JSON.parse(stateData.value);
    const charge = (qty / 1000) * state.price;
    state.quantity = qty;
    state.charge = charge;
    state.step = "confirm";
    await supabase.from("site_settings").upsert({ key: `tg_order_state_${chatId}`, value: JSON.stringify(state) });
    
    await editMessage(botToken, chatId, msgId,
      `🛒 <b>Xác nhận đơn hàng</b>\n\n📋 Dịch vụ: ${state.service_name}\n📎 Link: <code>${state.link}</code>\n📊 Số lượng: ${formatVND(qty)}\n💰 Giá: <b>${formatVND(Math.round(charge))}₫</b>\n\n✅ Xác nhận?`,
      { inline_keyboard: [
        [{ text: "✅ Xác nhận", callback_data: "order_confirm" }, { text: "❌ Hủy", callback_data: "order_cancel" }],
      ]});
    return true;
  }
  
  return false;
}

// ===== MAIN HANDLER =====
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const TELEGRAM_BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (!TELEGRAM_BOT_TOKEN) {
    return new Response(JSON.stringify({ error: "TELEGRAM_BOT_TOKEN not configured" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    const body = await req.json();
    const { action } = body;

    // ===== WEBHOOK: Telegram sends updates here =====
    if (action === "webhook" || body.update_id) {
      const update = body.update_id ? body : body.update;

      // Handle callback queries (inline keyboard button presses)
      if (update?.callback_query) {
        const cb = update.callback_query;
        const chatId = String(cb.message.chat.id);
        const msgId = cb.message.message_id;
        
        // Check order callbacks first
        const handled = await handleOrderCallbacks(TELEGRAM_BOT_TOKEN, supabase, chatId, msgId, cb.data);
        if (!handled) {
          await handleCallback(TELEGRAM_BOT_TOKEN, supabase, cb);
        }
        return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // Handle text messages
      const message = update?.message;
      if (message) {
        await handleTextMessage(TELEGRAM_BOT_TOKEN, supabase, message);
      }
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ===== AUTH GATE for all non-webhook actions =====
    const caller = await getCallerUser(req);
    if (!caller) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: callerIsAdmin } = await supabase.rpc("has_role", {
      _user_id: caller.id, _role: "admin",
    });

    // Actions a normal user may invoke for themselves
    const SELF_ACTIONS = new Set(["login_alert", "get_bot_info", "disconnect", "balance_alert", "send_notification", "notify_order_status"]);

    if (!callerIsAdmin) {
      if (!SELF_ACTIONS.has(action)) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      // Force body.user_id to caller for self-scoped actions
      if (body.user_id && body.user_id !== caller.id) {
        return new Response(JSON.stringify({ error: "Forbidden: user_id mismatch" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      body.user_id = caller.id;
    }

    // ===== SEND NOTIFICATION =====
    if (action === "send_notification") {
      const { user_id, message: msg, title } = body;
      const { data: profile } = await supabase.from("profiles").select("telegram_chat_id, telegram_notifications")
        .eq("user_id", user_id).single();
      if (!profile?.telegram_chat_id || !profile?.telegram_notifications) {
        return new Response(JSON.stringify({ ok: false, reason: "telegram_not_linked" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      await sendMessage(TELEGRAM_BOT_TOKEN, profile.telegram_chat_id, `🔔 <b>${title || "Thông báo"}</b>\n\n${msg}`);
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ===== NOTIFY ORDER STATUS CHANGE =====
    if (action === "notify_order_status") {
      const { user_id, order_id, status, service_name, charge } = body;
      if (!(await isNotifyEnabled(supabase, "telegram_notify_order_status"))) {
        return new Response(JSON.stringify({ ok: true, skipped: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const { data: profile } = await supabase.from("profiles").select("telegram_chat_id, telegram_notifications, username")
        .eq("user_id", user_id).single();
      if (!profile?.telegram_chat_id || !profile?.telegram_notifications) {
        return new Response(JSON.stringify({ ok: false, reason: "telegram_not_linked" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const template = await getTemplate(supabase, "tg_template_order_status",
        `📦 <b>Cập nhật đơn hàng</b>\n\nMã đơn: <code>{order_id}</code>\nDịch vụ: {service_name}\nGiá: {charge}₫\nTrạng thái: <b>{status}</b>`);
      const msg = applyTemplate(template, {
        order_id: order_id?.substring(0, 8) || "", service_name: service_name || "N/A",
        charge: charge ? formatVND(charge) : "0", status: statusMap[status] || status, username: profile.username || "",
      });
      await sendMessage(TELEGRAM_BOT_TOKEN, profile.telegram_chat_id, msg);
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ===== LOGIN ALERT =====
    if (action === "login_alert") {
      const { user_id, ip, user_agent, timestamp } = body;
      if (!(await isNotifyEnabled(supabase, "telegram_notify_login"))) {
        return new Response(JSON.stringify({ ok: true, skipped: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const { data: profile } = await supabase.from("profiles").select("telegram_chat_id, telegram_notifications, username")
        .eq("user_id", user_id).single();
      if (!profile?.telegram_chat_id || !profile?.telegram_notifications) {
        return new Response(JSON.stringify({ ok: false, reason: "telegram_not_linked" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      let location = "Không xác định", isp = "";
      try {
        const geoRes = await fetch(`http://ip-api.com/json/${ip}?fields=status,country,regionName,city,isp,query&lang=vi`);
        const geo = await geoRes.json();
        if (geo.status === "success") {
          location = `${geo.city || ""}, ${geo.regionName || ""}, ${geo.country || ""}`.replace(/^,\s*|,\s*$/g, "").replace(/,\s*,/g, ",");
          isp = geo.isp || "";
        }
      } catch { /* ignore */ }
      const ua = user_agent || "Unknown";
      let device = "Không xác định";
      if (ua.includes("iPhone")) device = "iPhone"; else if (ua.includes("iPad")) device = "iPad";
      else if (ua.includes("Android")) device = "Android"; else if (ua.includes("Windows")) device = "Windows PC";
      else if (ua.includes("Macintosh")) device = "Mac"; else if (ua.includes("Linux")) device = "Linux";
      let browser = "Không xác định";
      if (ua.includes("Chrome") && !ua.includes("Edg")) browser = "Chrome";
      else if (ua.includes("Firefox")) browser = "Firefox"; else if (ua.includes("Safari") && !ua.includes("Chrome")) browser = "Safari";
      else if (ua.includes("Edg")) browser = "Edge"; else if (ua.includes("Opera") || ua.includes("OPR")) browser = "Opera";
      const loginTime = timestamp || new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
      const template = await getTemplate(supabase, "tg_template_login_alert",
        `🔐 <b>Cảnh báo đăng nhập</b>\n\n👤 Tài khoản: <b>{username}</b>\n🌐 IP: <code>{ip}</code>\n📍 Vị trí: {location}\n🏢 ISP: {isp}\n💻 Thiết bị: {device}\n🌍 Trình duyệt: {browser}\n⏰ Thời gian: {time}\n\n⚠️ Nếu không phải bạn, hãy đổi mật khẩu ngay!`);
      const msg = applyTemplate(template, { username: profile.username || "", ip: ip || "N/A", location, isp, device, browser, time: loginTime });
      await sendMessage(TELEGRAM_BOT_TOKEN, profile.telegram_chat_id, msg);
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ===== BALANCE ALERT =====
    if (action === "balance_alert") {
      const { data: profiles } = await supabase.from("profiles")
        .select("user_id, username, balance, telegram_chat_id, telegram_balance_alert")
        .eq("telegram_notifications", true).gt("telegram_balance_alert", 0).not("telegram_chat_id", "is", null);
      const template = await getTemplate(supabase, "tg_template_balance_alert",
        `⚠️ <b>Cảnh báo số dư thấp!</b>\n\n👤 Tài khoản: <b>{username}</b>\n💰 Số dư hiện tại: <b>{balance}₫</b>\n🔔 Mức cảnh báo: <b>{threshold}₫</b>\n\nVui lòng nạp thêm tiền.`);
      let sent = 0;
      for (const p of profiles || []) {
        if (p.balance < p.telegram_balance_alert) {
          try {
            await sendMessage(TELEGRAM_BOT_TOKEN, p.telegram_chat_id!, applyTemplate(template, {
              username: p.username || "", balance: formatVND(p.balance), threshold: formatVND(p.telegram_balance_alert),
            }));
            sent++;
          } catch { /* skip */ }
        }
      }
      return new Response(JSON.stringify({ ok: true, sent }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ===== SEND BROADCAST =====
    if (action === "send_broadcast") {
      const { message: msg, title, image_url } = body;
      const { data: profiles } = await supabase.from("profiles").select("telegram_chat_id")
        .eq("telegram_notifications", true).not("telegram_chat_id", "is", null);
      let sent = 0;
      for (const p of profiles || []) {
        try {
          if (image_url) {
            await sendPhoto(TELEGRAM_BOT_TOKEN, p.telegram_chat_id!, image_url, `📢 <b>${title || "Thông báo"}</b>\n\n${msg}`);
          } else {
            await sendMessage(TELEGRAM_BOT_TOKEN, p.telegram_chat_id!, `📢 <b>${title || "Thông báo"}</b>\n\n${msg}`);
          }
          sent++;
        } catch { /* skip */ }
      }
      return new Response(JSON.stringify({ ok: true, sent }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ===== AI GENERATE BROADCAST =====
    if (action === "ai_generate_broadcast") {
      const { prompt, style } = body;
      const styleMap: Record<string, string> = {
        promotion: "Viết tin nhắn quảng cáo khuyến mãi hấp dẫn, tạo cảm giác urgency",
        update: "Viết thông báo cập nhật hệ thống chuyên nghiệp, rõ ràng",
        event: "Viết thông báo sự kiện sôi động, thu hút người tham gia",
        notice: "Viết thông báo quan trọng, nghiêm túc nhưng thân thiện",
      };
      const aiText = await askAI(prompt,
        `Bạn là chuyên gia viết nội dung broadcast Telegram cho SMM Panel.
${styleMap[style] || styleMap.promotion}
Quy tắc:
- Dùng HTML tags: <b>, <i>, <code> (KHÔNG dùng markdown)
- Dùng emoji phù hợp
- Ngắn gọn, súc tích, tối đa 500 ký tự
- Tạo call-to-action rõ ràng
- Viết bằng tiếng Việt`);
      return new Response(JSON.stringify({ ok: true, content: aiText }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ===== NOTIFY ADMIN (realtime webhook) =====
    if (action === "notify_admin") {
      const { event_type, data: eventData } = body;
      // Get all admin chat IDs
      const { data: adminRoles } = await supabase.from("user_roles").select("user_id").eq("role", "admin");
      if (!adminRoles?.length) return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      
      const adminIds = adminRoles.map((r: any) => r.user_id);
      const { data: adminProfiles } = await supabase.from("profiles").select("telegram_chat_id")
        .in("user_id", adminIds).not("telegram_chat_id", "is", null);
      
      let msg = "";
      if (event_type === "new_order") {
        msg = `🆕 <b>Đơn hàng mới!</b>\n\n👤 User: ${eventData.username || "N/A"}\n📋 DV: ${eventData.service_name || "N/A"}\n📊 SL: ${formatVND(eventData.quantity || 0)}\n💰 Giá: ${formatVND(eventData.charge || 0)}₫`;
      } else if (event_type === "new_deposit") {
        msg = `💰 <b>Nạp tiền mới!</b>\n\n👤 User: ${eventData.username || "N/A"}\n💵 Số tiền: ${formatVND(eventData.amount || 0)}₫\n💳 Phương thức: ${eventData.method || "N/A"}`;
      } else if (event_type === "new_ticket") {
        msg = `🎫 <b>Ticket mới!</b>\n\n👤 User: ${eventData.username || "N/A"}\n📝 Chủ đề: ${eventData.subject || "N/A"}`;
      } else if (event_type === "new_user") {
        msg = `👤 <b>User mới đăng ký!</b>\n\n📧 Username: ${eventData.username || "N/A"}`;
      } else {
        msg = `🔔 <b>${event_type}</b>\n\n${JSON.stringify(eventData || {})}`;
      }
      
      let sent = 0;
      for (const ap of adminProfiles || []) {
        try { await sendMessage(TELEGRAM_BOT_TOKEN, ap.telegram_chat_id!, msg); sent++; } catch { /* skip */ }
      }
      return new Response(JSON.stringify({ ok: true, sent }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ===== SETUP WEBHOOK =====
    if (action === "setup_webhook") {
      const webhookUrl = `${supabaseUrl}/functions/v1/telegram-bot`;
      const res = await fetch(`${TELEGRAM_API}${TELEGRAM_BOT_TOKEN}/setWebhook`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: webhookUrl }),
      });
      const result = await res.json();
      return new Response(JSON.stringify({ ok: true, result }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ===== GET BOT INFO =====
    if (action === "get_bot_info") {
      const res = await fetch(`${TELEGRAM_API}${TELEGRAM_BOT_TOKEN}/getMe`);
      const result = await res.json();
      return new Response(JSON.stringify(result), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ===== DISCONNECT =====
    if (action === "disconnect") {
      const authHeader = req.headers.get("Authorization");
      if (!authHeader) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      const { data: { user } } = await createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: authHeader } },
      }).auth.getUser();
      if (user) {
        await supabase.from("profiles").update({ telegram_chat_id: null, telegram_notifications: false, telegram_otp: false }).eq("user_id", user.id);
      }
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: msg }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
