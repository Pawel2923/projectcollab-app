import { BackButton } from "@/shared/ui"
import { m } from "@/paraglide/messages"

export interface CookiePolicyViewProps {
  referer?: string
}

export function CookiePolicyView({ referer }: CookiePolicyViewProps) {
  const rows = [
    {
      name: "token",
      storage: "HttpOnly Cookie (Secure, SameSite=Lax)",
      purpose: m.policy_cookies_item_token(),
      duration: "1 hour",
    },
    {
      name: "refresh_token",
      storage: "HttpOnly Cookie (Secure, SameSite=Lax)",
      purpose: m.policy_cookies_item_refresh(),
      duration: "30 days",
    },
    {
      name: "mercureAuthorization",
      storage: "HttpOnly Cookie (Secure, SameSite=Lax)",
      purpose: m.policy_cookies_item_mercure(),
      duration: "1 hour",
    },
    {
      name: "oauth_state",
      storage: "HttpOnly Cookie (Secure, SameSite=Lax)",
      purpose: m.policy_cookies_item_oauth_state(),
      duration: "10 minutes",
    },
    {
      name: "PARAGLIDE_LOCALE",
      storage: "localStorage",
      purpose: m.policy_cookies_item_locale(),
      duration: "Until cleared",
    },
    {
      name: "theme, pc_*",
      storage: "localStorage",
      purpose: m.policy_cookies_item_ui_prefs(),
      duration: "Until cleared",
    },
    {
      name: "auth_created_identity",
      storage: "sessionStorage",
      purpose: m.policy_cookies_item_created_identity(),
      duration: "Tab session / cleared on completion",
    },
  ]

  return (
    <>
      <BackButton
        href={referer || "/"}
        label={m.common_back()}
        position="fixed"
      />

      <main className="mx-auto max-w-3xl px-4 py-12 text-foreground">
        <h1 className="mb-4 text-3xl font-bold">{m.policy_cookies_title()}</h1>
        <p className="mb-8 text-base leading-relaxed text-muted-foreground">
          {m.policy_cookies_intro()}
        </p>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/50 text-xs text-muted-foreground uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">
                  {m.policy_cookies_table_name()}
                </th>
                <th className="px-4 py-3 font-medium">
                  {m.policy_cookies_table_type()}
                </th>
                <th className="px-4 py-3 font-medium">
                  {m.policy_cookies_table_purpose()}
                </th>
                <th className="px-4 py-3 font-medium">
                  {m.policy_cookies_table_duration()}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr key={row.name}>
                  <td className="px-4 py-3 font-mono text-xs font-medium">
                    {row.name}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {row.storage}
                  </td>
                  <td className="px-4 py-3">{row.purpose}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {row.duration}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      <footer className="mx-auto max-w-3xl px-4 pb-8 text-center text-sm text-muted-foreground">
        {m.policy_cookies_footer()}
      </footer>
    </>
  )
}
