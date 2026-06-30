
-- Create storage bucket for editor uploads
INSERT INTO storage.buckets (id, name, public) VALUES ('editor-uploads', 'editor-uploads', true);

-- Allow authenticated users to upload files
CREATE POLICY "Authenticated users can upload editor files"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'editor-uploads');

-- Allow anyone to view uploaded files (public bucket)
CREATE POLICY "Anyone can view editor uploads"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'editor-uploads');

-- Allow admins to delete editor files
CREATE POLICY "Admins can delete editor files"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'editor-uploads' AND public.has_role(auth.uid(), 'admin'::public.app_role));
