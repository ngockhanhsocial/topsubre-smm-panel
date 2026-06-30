import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, requireUser } from "../_shared/auth.ts";

// Resolve shortened/share Facebook URLs by following redirects
async function resolveUrl(url: string): Promise<string> {
  try {
    const res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
    });
    return res.url || url;
  } catch {
    // If HEAD fails, try GET
    try {
      const res = await fetch(url, {
        redirect: "follow",
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
      });
      return res.url || url;
    } catch {
      return url;
    }
  }
}

// Check if a URL is a shortened/share Facebook link that needs resolving
function needsResolving(url: string): boolean {
  const patterns = [
    /facebook\.com\/share\//i,
    /fb\.com\//i,
    /fb\.watch\//i,
    /fb\.me\//i,
    /m\.me\//i,
    /l\.facebook\.com\//i,
    /lm\.facebook\.com\//i,
  ];
  return patterns.some(p => p.test(url));
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const { error: authError } = await requireUser(req);
  if (authError) return authError;

  try {
    const token = Deno.env.get("HACKLIKE17_API_TOKEN");
    if (!token) {
      return new Response(JSON.stringify({ error: "API token not configured" }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { action, link, username } = await req.json();

    let apiUrl = "";
    const formData = new URLSearchParams();
    formData.append("token", token);

    if (action === "get-link-uid") {
      apiUrl = "https://hacklike17.com/api/get_link_uid";

      // Resolve shortened/share links first
      let finalLink = link || "";
      if (finalLink && needsResolving(finalLink)) {
        finalLink = await resolveUrl(finalLink);
      }
      formData.append("link", finalLink);

    } else if (action === "get-uid") {
      apiUrl = "https://hacklike17.com/api/get-uid";

      // If username looks like a URL, extract the actual username
      let finalUsername = username || "";
      if (finalUsername.includes("facebook.com")) {
        // Resolve share links first
        if (needsResolving(finalUsername)) {
          finalUsername = await resolveUrl(finalUsername);
        }
        // Extract username from URL
        finalUsername = finalUsername
          .replace(/^https?:\/\/(www\.|m\.)?facebook\.com\//, "")
          .replace(/\/.*$/, "")
          .replace(/\?.*$/, "");
      }
      formData.append("username", finalUsername);

    } else if (action === "get-tiktok-info") {
      apiUrl = "https://hacklike17.com/api/get-tiktok-info";
      formData.append("link", link || "");
    } else {
      return new Response(JSON.stringify({ error: "Invalid action" }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formData.toString(),
    });

    const data = await response.json();

    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
