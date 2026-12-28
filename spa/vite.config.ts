import { paraglideVitePlugin } from "@inlang/paraglide-js"
import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import tanstackRouter from "@tanstack/router-plugin/vite"
import { defineConfig, loadEnv } from "vite"

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "")
  const rawTarget =
    env.VITE_BACKEND_URL || env.BACKEND_URL || "https://localhost"
  const target = rawTarget.replace(/\/core-api\/?$/, "").replace(/\/$/, "")

  return {
    base: "/",
    server: {
      proxy: {
        "/core-api": {
          target,
          changeOrigin: true,
          secure: false,
        },
        "/.well-known/mercure": {
          target,
          changeOrigin: true,
          secure: false,
        },
      },
    },
    plugins: [
      paraglideVitePlugin({
        project: "./project.inlang",
        outdir: "./src/paraglide",
        emitTsDeclarations: true,
        outputStructure: "locale-modules",
        strategy: [
          "localStorage",
          "globalVariable",
          "preferredLanguage",
          "baseLocale",
        ],
      }),
      tanstackRouter({ target: "react", autoCodeSplitting: true }),
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        "@": resolve(import.meta.dirname, "./src"),
      },
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: "vendor-react",
                test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                priority: 30,
              },
              {
                name: "vendor-tanstack",
                test: /node_modules[\\/]@tanstack[\\/]/,
                priority: 25,
              },
              {
                name: "vendor-ui",
                test: /node_modules[\\/](@base-ui|lucide-react|@dnd-kit)[\\/]/,
                priority: 20,
              },
              {
                name: "vendor-forms",
                test: /node_modules[\\/](react-hook-form|@hookform|zod)[\\/]/,
                priority: 15,
              },
              {
                name: "vendor-date",
                test: /node_modules[\\/]date-fns[\\/]/,
                priority: 10,
              },
            ],
          },
        },
      },
    },
  }
})
