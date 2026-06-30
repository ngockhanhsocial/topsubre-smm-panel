import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

const LOVABLE_CLOUD_FALLBACK = {
  url: "https://ogetviktwffkwynxuqeo.supabase.co",
  publishableKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9nZXR2aWt0d2Zma3d5bnh1cWVvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzExNTY0NzYsImV4cCI6MjA4NjczMjQ3Nn0.myzzg2IDZCUaG-EcIl-7Thqmg3Ea2KaifqL-xdfCxyo",
  projectId: "ogetviktwffkwynxuqeo",
};

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    base: "/",
    appType: "spa",
    server: {
      host: true,
      port: 8080,
      strictPort: true,
      allowedHosts: [
        "sb-3fippyqxlor5.vercel.run",
        "localhost",
        "127.0.0.1",
      ],
      hmr: {
        overlay: false,
      },
    },
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(env.VITE_SUPABASE_URL || LOVABLE_CLOUD_FALLBACK.url),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(env.VITE_SUPABASE_PUBLISHABLE_KEY || LOVABLE_CLOUD_FALLBACK.publishableKey),
      "import.meta.env.VITE_SUPABASE_PROJECT_ID": JSON.stringify(env.VITE_SUPABASE_PROJECT_ID || LOVABLE_CLOUD_FALLBACK.projectId),
    },
    plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            // Vendor chunks
            "vendor-react": ["react", "react-dom", "react-router-dom"],
            "vendor-query": ["@tanstack/react-query"],
            "vendor-supabase": ["@supabase/supabase-js"],
          },
          chunkFileNames: "chunks/[name]-[hash].js",
          entryFileNames: "js/[name]-[hash].js",
          assetFileNames: (assetInfo) => {
            const info = assetInfo.name.split(".");
            const ext = info[info.length - 1];
            if (/png|jpe?g|gif|svg/.test(ext)) {
              return `images/[name]-[hash][extname]`;
            } else if (/woff|woff2|eot|ttf|otf/.test(ext)) {
              return `fonts/[name]-[hash][extname]`;
            }
            return `[name]-[hash][extname]`;
          },
        },
      },
      minify: "esbuild",
    },
  };
});
