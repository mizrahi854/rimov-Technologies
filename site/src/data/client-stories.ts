/**
 * Client stories (testimonials) for the home gallery.
 *
 * Add only real, approved screenshots: put a 9:16 image (e.g. 1080×1920, WebP) in public/media/stories/
 * and add an entry below. As soon as this list has entries, the gallery shows them instead of the templates.
 *
 * While it is empty, the gallery shows branded *templates* — and only in development and on preview deployments
 * (see __STORY_TEMPLATES__ in vite.config.ts). On production an empty list hides the section entirely,
 * so a placeholder is never published as a testimonial.
 */
export type Story = {
  /** /media/stories/<file>.webp */
  src: string
  /** what the screenshot says, for screen readers */
  alt: string
  /** optional short headline shown on the card */
  title?: string
}

export const STORIES: Story[] = []
