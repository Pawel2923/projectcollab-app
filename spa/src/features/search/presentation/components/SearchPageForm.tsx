import { zodResolver } from "@hookform/resolvers/zod"
import { Search } from "lucide-react"
import * as React from "react"
import { useForm, useWatch } from "react-hook-form"
import { z } from "zod"
import { m } from "@/paraglide/messages"
import { Button, Input } from "@/shared/ui"
import { normalizeSearchQuery } from "../../domain/models/search-results"
import { useDebouncedValue } from "../hooks/use-debounced-value"

function createSearchFormSchema() {
  return z.object({
    query: z.string().transform((value) => normalizeSearchQuery(value)),
  })
}

type SearchFormValues = z.infer<ReturnType<typeof createSearchFormSchema>>

export interface SearchPageFormProps {
  readonly initialQuery?: string
  readonly onSubmitQuery: (query: string) => void
}

export function SearchPageForm({
  initialQuery = "",
  onSubmitQuery,
}: SearchPageFormProps) {
  const schema = React.useMemo(() => createSearchFormSchema(), [])
  const normalizedInitialQuery = normalizeSearchQuery(initialQuery)
  const { register, handleSubmit, reset, control, getValues } =
    useForm<SearchFormValues>({
      resolver: zodResolver(schema),
      defaultValues: {
        query: normalizedInitialQuery,
      },
    })

  const watchedQuery = useWatch({ control, name: "query" }) ?? ""
  const debouncedQuery = useDebouncedValue(watchedQuery, 300)
  const lastSubmittedRef = React.useRef(normalizedInitialQuery)

  React.useEffect(() => {
    lastSubmittedRef.current = normalizedInitialQuery
    if (normalizeSearchQuery(getValues("query")) !== normalizedInitialQuery) {
      reset({ query: normalizedInitialQuery })
    }
  }, [normalizedInitialQuery, getValues, reset])

  React.useEffect(() => {
    const normalizedDebounced = normalizeSearchQuery(debouncedQuery)
    if (normalizedDebounced !== lastSubmittedRef.current) {
      lastSubmittedRef.current = normalizedDebounced
      onSubmitQuery(normalizedDebounced)
    }
  }, [debouncedQuery, onSubmitQuery])

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    void handleSubmit((values) => {
      lastSubmittedRef.current = values.query
      onSubmitQuery(values.query)
    })(event)
  }

  return (
    <form onSubmit={handleFormSubmit} className="w-full" noValidate>
      <div className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-4 size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          autoComplete="off"
          aria-label={m.search_page_input_aria_label()}
          placeholder={m.search_page_input_placeholder()}
          className="h-10 w-full rounded-full bg-background pr-12 pl-11"
          autoFocus
          {...register("query")}
        />
        <Button
          type="submit"
          variant="ghost"
          size="icon-sm"
          aria-label={m.search_page_submit_aria_label()}
          className="absolute right-1.5 rounded-full"
        >
          <Search className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </form>
  )
}
