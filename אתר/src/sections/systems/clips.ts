/** Walkthrough recordings of the live demos (recorded from the live demos by site/scripts/record-demos.js). `start` skips the page load. */
export type Clip = { src: string; poster: string; vtt: string; start: number; length: number; w: number; h: number }
export const CLIPS: Record<string, Clip> = {
  crm: { src: '/media/systems/video/crm.webm', poster: '/media/systems/video/crm-poster.jpg', vtt: '/media/systems/video/crm.vtt', start: 3.08, length: 21.31, w: 990, h: 656 },
  cal: { src: '/media/systems/video/cal.webm', poster: '/media/systems/video/cal-poster.jpg', vtt: '/media/systems/video/cal.vtt', start: 3.1, length: 15.56, w: 1158, h: 460 },
  ops: { src: '/media/systems/video/ops.webm', poster: '/media/systems/video/ops-poster.jpg', vtt: '/media/systems/video/ops.vtt', start: 3.1, length: 16.66, w: 1158, h: 450 },
  bill: { src: '/media/systems/video/bill.webm', poster: '/media/systems/video/bill-poster.jpg', vtt: '/media/systems/video/bill.vtt', start: 3.1, length: 15.16, w: 1158, h: 814 },
  site: { src: '/media/systems/video/site.webm', poster: '/media/systems/video/site-poster.jpg', vtt: '/media/systems/video/site.vtt', start: 3.09, length: 15.81, w: 1158, h: 450 },
  data: { src: '/media/systems/video/data.webm', poster: '/media/systems/video/data-poster.jpg', vtt: '/media/systems/video/data.vtt', start: 3.09, length: 13.32, w: 1158, h: 618 },
}
