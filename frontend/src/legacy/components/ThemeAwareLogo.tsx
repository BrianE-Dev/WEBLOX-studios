// @ts-nocheck
export default function ThemeAwareLogo({ alt = 'WEBLOX Studios', small = false }) {
  const size = small ? '-small' : ''
  return <span className={`theme-aware-logo${small ? ' theme-aware-logo-small' : ''}`} aria-label={alt}>
    <img className="theme-logo-dark" src={`/assets/logo-dark${size}.png`} alt={alt} />
    <img className="theme-logo-light" src={`/assets/logo-light${size}.png`} alt={alt} />
  </span>
}
