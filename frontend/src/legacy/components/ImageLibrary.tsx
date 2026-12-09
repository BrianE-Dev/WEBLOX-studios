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
  const [dragging, setDragging] = useState(false)
  const [search, setSearch] = useState('')
  const [fileFilter, setFileFilter] = useState('all')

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

  const uploadFiles = async (files) => {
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

  const upload = async (event) => { const files = [...(event.currentTarget.files || [])]; event.currentTarget.value = ''; await uploadFiles(files) }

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

  const filteredImages = images.filter((image) => {
    const isImage = image.contentType.startsWith('image/')
    const matchesType = fileFilter === 'all' || (fileFilter === 'images' ? isImage : !isImage)
    return matchesType && image.originalName.toLowerCase().includes(search.trim().toLowerCase())
  })
  const usagePercent = Math.min(100, Math.round((usage.byteSize / (50 * 1024 * 1024)) * 100))

  return <section className="image-library-panel">
    <header className="image-library-head">
      <div className="image-library-heading"><span className="image-library-kicker">WORKSPACE FILES</span><h2>Your media library</h2><p>Keep images and documents ready to reuse across your workspace.</p></div>
      <aside className="image-library-usage" aria-label={`${usage.count} of 200 files used, ${formatSize(usage.byteSize)} of 50 megabytes used`}>
        <div className="image-library-usage-top"><span>Storage used</span><b>{formatSize(usage.byteSize)} <small>/ 50 MB</small></b></div>
        <div className="image-library-progress" role="progressbar" aria-label="Storage used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={usagePercent}><span style={{ width: `${usagePercent}%` }} /></div>
        <div className="image-library-usage-bottom"><b>{usage.count} <small>/ 200 files</small></b><span>{50 - usagePercent}% available</span></div>
      </aside>
    </header>
    <label className={`image-library-upload${dragging?' is-dragging':''}${busy?' is-busy':''}`} htmlFor="dashboardImageUpload" onDragOver={event=>{event.preventDefault();setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={event=>{event.preventDefault();setDragging(false);void uploadFiles([...event.dataTransfer.files])}}>
      <span className="image-library-upload-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 15.5v3A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
      <span className="image-library-upload-copy"><strong>{busy?'Uploading your files…':'Drag files here to upload'}</strong><span>or <b>browse your device</b></span></span>
      <span className="image-library-upload-meta">Images and documents <i>·</i> Up to 5 MB per file</span>
      <input id="dashboardImageUpload" type="file" multiple disabled={busy} accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.pdf,.doc,.docx" onChange={upload} />
    </label>
    {error && <p className="image-library-error" role="alert">{error}</p>}
    {notice && <p className="image-library-notice" role="status">{notice}</p>}
    <div className="image-library-files-head"><div><span className="image-library-kicker">YOUR LIBRARY</span><h3>Uploaded files <span>{images.length}</span></h3></div>{images.length > 0 && <div className="image-library-tools"><label className="image-library-search"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.7"/><path d="m16 16 4.2 4.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg><input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search files" aria-label="Search files" /></label><div className="image-library-filters" role="group" aria-label="Filter files">{[['all','All files'],['images','Images'],['documents','Documents']].map(([key,label])=><button key={key} type="button" className={fileFilter===key?'is-active':''} aria-pressed={fileFilter===key} onClick={()=>setFileFilter(key)}>{label}</button>)}</div></div>}</div>
    {loading ? <div className="image-library-state">Loading your files…</div> : images.length ? filteredImages.length ? <div className="image-library-grid">{filteredImages.map((image) => <article className="image-library-item" key={image.id}>
      <div className="image-library-preview">{image.contentType.startsWith('image/') ? <img src={image.url} alt={image.originalName} loading="lazy" /> : <div className="image-library-pdf-preview"><span className="image-library-file-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M6.5 3.75h7l4 4v12.5H6.5a1.5 1.5 0 0 1-1.5-1.5v-13a2 2 0 0 1 1.5-2Z" stroke="currentColor" strokeWidth="1.5"/><path d="M13 4v4h4M8 13h8M8 16h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg></span><b>{fileTypeLabels[image.contentType] || 'FILE'}</b></div>}<span className="image-library-file-size">{formatSize(image.byteSize)}</span></div>
      <div className="image-library-item-info"><strong title={image.originalName}>{image.originalName}</strong><small>Added {new Date(image.createdAt).toLocaleDateString()}</small><input readOnly aria-label={`URL for ${image.originalName}`} value={absoluteMediaUrl(image)} onFocus={(event) => event.currentTarget.select()} /></div>
      <div className="image-library-item-actions"><button className="button secondary" type="button" onClick={() => copyUrl(image)}>Copy link</button><a className="button secondary image-library-open" href={image.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${image.originalName}`}>Open</a><button className="image-library-delete" type="button" disabled={busy} onClick={() => deleteImage(image)} aria-label={`Delete ${image.originalName}`} title="Delete file"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4.5 7h15M9 7V4.5h6V7m2.5 0-.8 12H7.3L6.5 7m3.5 3v5m4-5v5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg></button></div>
    </article>)}</div> : <div className="image-library-state">No files match “{search || (fileFilter === 'images' ? 'Images' : 'Documents')}”. Try another search or filter.</div> : <div className="image-library-empty"><span className="image-library-empty-icon" aria-hidden="true">✦</span><b>Your library is ready for its first file</b><span>Upload an image or document to reuse it anywhere in your workspace.</span></div>}
  </section>
}
