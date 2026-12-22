type LoginLogoProps = {
  alt?: string;
  className?: string;
};

export default function LoginLogo({ alt = 'webloxel', className = '' }: LoginLogoProps) {
  return <img src="/assets/brand-mark-dark.jpeg" alt={alt} className={className} />;
}
