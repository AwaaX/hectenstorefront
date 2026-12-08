type JsonLdProps = {
  id: string
  data: Record<string, unknown>
}

/**
 * JSON for an inline <script>: "<" is escaped so text from the catalogue
 * (descriptions, reviews) can never close the script tag early.
 */
const serialize = (data: Record<string, unknown>) =>
  JSON.stringify(data).replace(/</g, "\\u003c")

export default function JsonLd({ id, data }: JsonLdProps) {
  return (
    <script
      id={id}
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serialize(data) }}
    />
  )
}
