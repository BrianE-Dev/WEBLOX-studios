ALTER TABLE dashboard_images
  ADD COLUMN IF NOT EXISTS cloudinary_url text,
  ADD COLUMN IF NOT EXISTS cloudinary_public_id text,
  ADD COLUMN IF NOT EXISTS cloudinary_resource_type text;

ALTER TABLE dashboard_images
  DROP CONSTRAINT IF EXISTS dashboard_images_content_type_check;

ALTER TABLE dashboard_images
  ADD CONSTRAINT dashboard_images_content_type_check
  CHECK (content_type IN (
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ));
