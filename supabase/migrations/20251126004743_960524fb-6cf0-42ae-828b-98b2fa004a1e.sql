-- Create storage bucket for stories
INSERT INTO storage.buckets (id, name, public) 
VALUES ('stories', 'stories', true);

-- Storage policies for stories
CREATE POLICY "Users can upload their own stories"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'stories' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Stories are publicly viewable"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'stories');

CREATE POLICY "Users can delete their own stories"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'stories' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Create stories table
CREATE TABLE public.stories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  filter TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours')
);

-- Enable RLS
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;

-- Stories policies
CREATE POLICY "Users can view stories from friends"
ON public.stories FOR SELECT
TO authenticated
USING (
  user_id = auth.uid() OR
  EXISTS (
    SELECT 1 FROM public.friendships
    WHERE (user_id_1 = auth.uid() AND user_id_2 = stories.user_id)
       OR (user_id_2 = auth.uid() AND user_id_1 = stories.user_id)
  )
);

CREATE POLICY "Users can insert their own stories"
ON public.stories FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete their own stories"
ON public.stories FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- Create story_likes table
CREATE TABLE public.story_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id UUID NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(story_id, user_id)
);

-- Enable RLS
ALTER TABLE public.story_likes ENABLE ROW LEVEL SECURITY;

-- Story likes policies
CREATE POLICY "Users can view likes on stories they can see"
ON public.story_likes FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.stories
    WHERE stories.id = story_likes.story_id
    AND (
      stories.user_id = auth.uid() OR
      EXISTS (
        SELECT 1 FROM public.friendships
        WHERE (user_id_1 = auth.uid() AND user_id_2 = stories.user_id)
           OR (user_id_2 = auth.uid() AND user_id_1 = stories.user_id)
      )
    )
  )
);

CREATE POLICY "Users can like stories from friends"
ON public.story_likes FOR INSERT
TO authenticated
WITH CHECK (
  user_id = auth.uid() AND
  EXISTS (
    SELECT 1 FROM public.stories
    WHERE stories.id = story_likes.story_id
    AND EXISTS (
      SELECT 1 FROM public.friendships
      WHERE (user_id_1 = auth.uid() AND user_id_2 = stories.user_id)
         OR (user_id_2 = auth.uid() AND user_id_1 = stories.user_id)
    )
  )
);

CREATE POLICY "Users can unlike stories"
ON public.story_likes FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- Enable realtime for stories and likes
ALTER PUBLICATION supabase_realtime ADD TABLE public.stories;
ALTER PUBLICATION supabase_realtime ADD TABLE public.story_likes;

-- Function to clean up expired stories
CREATE OR REPLACE FUNCTION delete_expired_stories()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.stories WHERE expires_at < NOW();
END;
$$;