import { backend, submit } from './config'

const form = document.querySelector<HTMLFormElement>('#inquiry')
if (backend && form) {
  form.hidden = false
  form.addEventListener('submit', async event => {
    event.preventDefault()
    const button = form.querySelector('button')!
    const status = form.querySelector('p')!
    if (button.disabled) return
    button.disabled = true
    status.textContent = 'Sending…'
    const fields = Object.fromEntries(new FormData(form))
    try {
      await submit({ contact: { ...fields, id: crypto.randomUUID() } })
      form.reset()
      status.textContent = 'Thanks for getting in touch. Your message was sent.'
      document.dispatchEvent(new Event('inquiry-sent'))
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : 'Please use the email link.'
    } finally {
      button.disabled = false
    }
  })
}

const privacy = document.querySelector<HTMLButtonElement>('#privacy')
const dialog = document.querySelector<HTMLDialogElement>('#analytics-choice')
if (backend && privacy && dialog) {
  privacy.hidden = false
  privacy.onclick = () => {
    if (dialog.open) dialog.close()
    dialog.showModal()
  }
  const blocked = navigator.doNotTrack === '1' || (navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl
  const start = () => import('./analytics').then(m => {
    // Tabs sharing a consent decision must reuse the first visitor and session IDs.
    if (navigator.locks) return navigator.locks.request('portfolio-analytics', () => m.start())
    m.start()
  }).catch(() => {})
  try {
    if (blocked) {
      privacy.textContent = 'Analytics disabled by browser'
      privacy.disabled = true
    } else {
      if (localStorage.getItem('analytics-choice') === 'yes') void start()
      if (!localStorage.getItem('analytics-choice') && !localStorage.getItem('portfolio-admin')) dialog.show()
      window.addEventListener('storage', event => {
        if (event.key !== 'analytics-choice' || !event.newValue) return
        dialog.returnValue = ''
        if (dialog.open) dialog.close()
        if (event.newValue === 'yes') void start()
      })
      dialog.onclose = () => {
        if (!['yes','no'].includes(dialog.returnValue)) return
        localStorage.setItem('analytics-choice', dialog.returnValue)
        if (dialog.returnValue === 'yes') void start()
        else {
          localStorage.removeItem('portfolio-visitor')
          localStorage.removeItem('portfolio-session')
          window.dispatchEvent(new StorageEvent('storage',{key:'analytics-choice',newValue:'no'}))
        }
      }
    }
  } catch { privacy.hidden = true }
}
