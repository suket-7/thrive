/** Structured data for search engines. "<" is escaped so that text can't end the script early. */
export const JsonLd = ({ data }: { data: object[] }) => (
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@graph": data }).replace(/</g, "\\u003c") }} />
);
