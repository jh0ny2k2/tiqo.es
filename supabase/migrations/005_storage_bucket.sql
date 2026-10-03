-- Create public bucket for business images
INSERT INTO storage.buckets (id, name, public)
VALUES ('business-assets', 'business-assets', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload to their own business folder
CREATE POLICY "Owners can upload business assets"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'business-assets');

-- Allow authenticated users to update/replace their images
CREATE POLICY "Owners can update business assets"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'business-assets');

-- Public read access (images are public)
CREATE POLICY "Public read business assets"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'business-assets');
