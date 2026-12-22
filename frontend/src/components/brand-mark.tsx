type BrandMarkProps = {
  alt?: string;
  className?: string;
};

export default function BrandMark({ alt = 'webloxel', className = '' }: BrandMarkProps) {
  return <img src="/assets/brand-mark.jpeg" alt={alt} className={className} />;
}
