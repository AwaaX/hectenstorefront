/**
 * Site-wide "noindex" switch for pre-production environments.
 * ROBOTS_NOINDEX=true (or 1) tells search engines not to index or follow any
 * page. Read at request time on the server, so it is set per environment
 * (staging) rather than baked into the build. Leave it unset on production.
 */
export const isNoIndexEnabled = (): boolean => {
  const value = process.env.ROBOTS_NOINDEX?.trim().toLowerCase()
  return value === "true" || value === "1"
}

/**
 * Robots for an indexable page, as hecten.com sends them (large image
 * previews, full snippets). Empty when the noindex switch is on, so a page
 * never overrides the site-wide "noindex" set in the root layout.
 */
export const indexableRobots = () =>
  isNoIndexEnabled()
    ? {}
    : {
        robots: {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-snippet": -1,
            "max-video-preview": -1,
            "max-image-preview": "large" as const,
          },
        },
      }
