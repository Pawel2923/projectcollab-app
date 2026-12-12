export interface ApiProjectReportDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id: number
  readonly name: string
  readonly type: string
  readonly format: string
  readonly locale?: string | null
  readonly createdAt: string
  readonly fileUrl: string
}
