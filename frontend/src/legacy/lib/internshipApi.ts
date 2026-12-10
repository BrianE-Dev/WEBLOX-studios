// @ts-nocheck
export async function submitInternshipApplication(formData) {
  const resume = formData.get('resume')
  if (!(resume instanceof File)) throw new Error('Please attach your CV or résumé.')
  const bytes = new Uint8Array(await resume.arrayBuffer())
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
  const application = Object.fromEntries(formData.entries())
  delete application.resume
  application.consent = formData.get('consent') === 'on'
  const response = await fetch('/api/internship-applications', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...application, resume: { name: resume.name, type: resume.type, data: btoa(binary) } }),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'We could not submit your application. Please try again.')
  return result
}
