// @ts-nocheck
export async function uploadWorkspaceFile(file) {
  const contentTypesByExtension = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  }
  const extension = file.name.split('.').pop()?.toLowerCase() || ''
  const supportedTypes = Object.values(contentTypesByExtension)
  const contentType = supportedTypes.includes(file.type) ? file.type : contentTypesByExtension[extension]
  if (!contentType) {
    throw new Error('Choose a JPEG, PNG, WebP, GIF, PDF, DOC, or DOCX file.')
  }
  if (!file.size || file.size > 5 * 1024 * 1024) throw new Error('Files must be smaller than 5 MB.')

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`))
    reader.readAsDataURL(file)
  })
  const response = await fetch('/api/media/library', {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: file.name, contentType, data: String(dataUrl).split(',')[1] }),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'File upload failed.')
  return result.image
}

export function absoluteMediaUrl(image) {
  return new URL(image.url, window.location.origin).href
}
