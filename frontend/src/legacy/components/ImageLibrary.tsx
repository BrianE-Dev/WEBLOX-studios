// @ts-nocheck
import { useEffect, useState } from 'react'
import { absoluteMediaUrl, uploadWorkspaceFile } from '../lib/imageLibrary.ts'

const formatSize = (bytes) => bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
const fileTypeLabels = {
  'application/pdf': 'PDF',
  'application/msword': 'DOC',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
}

async function libraryRequest(path = '/api/media/library', options = {}) {
  const response = await fetch(path, {
    ...options,
    credentials: 'include',
    headers: { 'content-type': 'application/json', ...options.headers },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'Media library request failed.')
  return data
}

export default function ImageLibrary() {
  const [images, setImages] = useState([])
  const [usage, setUsage] = useState({ byteSize: 0, count: 0 })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const loadImages = async () => {
    const result = await libraryRequest()
    setImages(result.images)
    setUsage(result.usage)
  }

  useEffect(() => {
    let active = true
    libraryRequest().then((result) => {
      if (!active) return
      setImages(result.images)
      setUsage(result.usage)
    }).catch((loadError) => {
      if (active) setError(loadError.message || 'Could not load your files and media.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const upload = async (event) => {
    const files = [...(event.currentTarget.files || [])]
    event.currentTarget.value = ''
    if (!files.length) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      for (const file of files) {
        await uploadWorkspaceFile(file)
      }
      await loadImages()
      setNotice(`${files.length} file${files.length === 1 ? '' : 's'} uploaded.`)
    } catch (uploadError) {
      await loadImages().catch(() => {})
      setError(uploadError.message || 'Could not upload these files.')
    } finally {
      setBusy(false)
    }
  }

  const copyUrl = async (image) => {
    const url = absoluteMediaUrl(image)
    try {
      await navigator.clipboard.writeText(url)
      setNotice('File URL copied. Paste it into a profile or portfolio field to reuse this file.')
      setError('')
    } catch {
      setError(`Copy failed. Select and copy this URL: ${url}`)
    }
  }

  const deleteImage = async (image) => {
    if (!window.confirm(`Delete ${image.originalName} from your files and media library? Any place using its URL will stop showing it.`)) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await libraryRequest(`/api/media/library/${image.id}`, { method: 'DELETE' })
      await loadImages()
      setNotice('File deleted.')
    } catch (deleteError) {
      setError(deleteError.message || 'Could not delete this file.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="image-library-panel">
    <header className="image-library-head"><div><span className="eyebrow">MEDIA</span><h2>Files and media library</h2><p>Upload profile images, portfolio images, PDFs, or Word documents. Copy a file URL to reuse it elsewhere.</p></div><div className="image-library-usage">{usage.count} / 200 files · {formatSize(usage.byteSize)} / 50 MB</div></header>
    <div className="image-library-upload"><label className="button" htmlFor="dashboardImageUpload">{busy ? 'Uploading…' : 'Upload files'}</label><input id="dashboardImageUpload" type="file" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.pdf,.doc,.docx" multiple disabled={busy} onChange={upload} /><span>JPEG, PNG, WebP, GIF, PDF, DOC, or DOCX · up to 5 MB each</span></div>
    {error && <p className="image-library-error" role="alert">{error}</p>}
    {notice && <p className="image-library-notice" role="status">{notice}</p>}
    {loading ? <p className="theme-settings-copy">Loading your files and media…</p> : images.length ? <div className="image-library-grid">{images.map((image) => <article className="image-library-item" key={image.id}>
      {image.contentType.startsWith('image/') ? <img src={image.url} alt={image.originalName} loading="lazy" /> : <div className="image-library-pdf-preview"><b>{fileTypeLabels[image.contentType] || 'FILE'}</b><a href={image.url} target="_blank" rel="noopener noreferrer" download={image.contentType === 'application/pdf' ? undefined : image.originalName}>{image.contentType === 'application/pdf' ? 'Open file' : 'Download file'}</a></div>}
      <div className="image-library-item-info"><strong title={image.originalName}>{image.originalName}</strong><small>{formatSize(image.byteSize)} · {new Date(image.createdAt).toLocaleDateString()}</small><input readOnly aria-label={`URL for ${image.originalName}`} value={absoluteMediaUrl(image)} onFocus={(event) => event.currentTarget.select()} /></div>
      <div className="image-library-item-actions"><button className="button secondary" type="button" onClick={() => copyUrl(image)}>Copy URL</button><button className="button secondary image-library-delete" type="button" disabled={busy} onClick={() => deleteImage(image)}>Delete</button></div>
    </article>)}</div> : <div className="image-library-empty">{error ? 'Your files could not be loaded.' : 'No files yet. Upload an image or document to get started.'}</div>}
  </section>
}
