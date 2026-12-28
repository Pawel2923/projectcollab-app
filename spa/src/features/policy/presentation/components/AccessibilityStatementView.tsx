import { BackButton } from "@/shared/ui"
import { m } from "@/paraglide/messages"
import { sanitizePolicyReferer } from "../../domain/services/policy-navigation"

export interface AccessibilityStatementViewProps {
  referer?: string
}

export function AccessibilityStatementView({
  referer,
}: AccessibilityStatementViewProps) {
  return (
    <>
      <BackButton
        href={sanitizePolicyReferer(referer)}
        label={m.common_back()}
        position="fixed"
      />

      <main className="mx-auto max-w-3xl px-4 py-12 text-foreground">
        <h1 className="mb-4 text-3xl font-bold">
          {m.policy_accessibility_title()}
        </h1>
        <p className="mb-8 text-base leading-relaxed text-muted-foreground">
          {m.policy_accessibility_intro()}
        </p>

        <section className="mb-8">
          <h2 className="mb-2 text-xl font-semibold">
            {m.policy_accessibility_measures_title()}
          </h2>
          <ul className="ml-4 list-inside list-disc space-y-2">
            <li>{m.policy_accessibility_measure1()}</li>
            <li>{m.policy_accessibility_measure2()}</li>
            <li>{m.policy_accessibility_measure3()}</li>
          </ul>
        </section>

        <section className="mb-8">
          <h2 className="mb-2 text-xl font-semibold">
            {m.policy_accessibility_feedback_title()}
          </h2>
          <p>{m.policy_accessibility_feedback_body()}</p>
        </section>
      </main>

      <footer className="mx-auto max-w-3xl px-4 pb-8 text-center text-sm text-muted-foreground">
        {m.policy_accessibility_footer()}
      </footer>
    </>
  )
}
