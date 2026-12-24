import { db, button, checkbox, label, el, section, toast } from './ui'

export async function settings(panel:HTMLElement,deploy:()=>Promise<void>) {
  const {data,error}=await db.from('site_settings').select('tracking,contact').single()
  if(error) throw error
  const tracking=checkbox('Accept consented analytics',data.tracking)
  const contact=checkbox('Accept new inquiries',data.contact)
  const password=el('input')
  password.type='password'
  password.autocomplete='new-password'
  password.minLength=12
  password.required=true
  panel.append(section('Collection',tracking.node,contact.node,button('Save preferences',async()=>{
    const {error}=await db.from('site_settings').update({tracking:tracking.field.checked,contact:contact.field.checked}).eq('id',true)
    if(error) throw error
    toast('Preferences saved.')
  })),section('Account',label('New password · 12 characters minimum',password),button('Update password',async()=>{
    if(!password.reportValidity()) return
    const {error}=await db.auth.updateUser({password:password.value})
    if(error) throw error
    password.value=''
    toast('Password updated.')
  })),section('GitHub Pages',el('p','GitHub checks for published changes twice an hour. Immediate builds require a dispatch token.'),button('Deploy portfolio',deploy)))
}
