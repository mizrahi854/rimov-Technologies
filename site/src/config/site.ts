/**
 * Single place for business details. Leave a value empty until it is real —
 * the UI hides anything that is not configured instead of inventing it.
 */
export const site = {
  name: 'RIMOV Technologies',
  /** Form backend. POST JSON {name, phone, email, message}. Empty = form shows an honest "not connected" notice. */
  contactEndpoint: import.meta.env.VITE_CONTACT_ENDPOINT ?? '',
  phone: '050-512-0820',
  email: '',
  whatsapp: '',
  social: {
    facebook: '',
    instagram: '',
    linkedin: '',
  },
}
