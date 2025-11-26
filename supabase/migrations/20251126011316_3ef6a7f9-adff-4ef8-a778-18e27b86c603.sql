-- Create post_replies table
CREATE TABLE public.post_replies (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  content TEXT,
  image_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.post_replies ENABLE ROW LEVEL SECURITY;

-- Create policies for post_replies
CREATE POLICY "Users can send replies to posts they can view" ON post_replies
  FOR INSERT WITH CHECK (
    user_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM posts
      WHERE posts.id = post_replies.post_id AND (
        posts.user_id = auth.uid() OR
        EXISTS (
          SELECT 1 FROM friendships
          WHERE (
            (user_id_1 = auth.uid() AND user_id_2 = posts.user_id) OR
            (user_id_2 = auth.uid() AND user_id_1 = posts.user_id)
          )
        )
      )
    )
  );

CREATE POLICY "Users can view replies on posts they can see" ON post_replies
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM posts
      WHERE posts.id = post_replies.post_id AND (
        posts.user_id = auth.uid() OR
        EXISTS (
          SELECT 1 FROM friendships
          WHERE (
            (user_id_1 = auth.uid() AND user_id_2 = posts.user_id) OR
            (user_id_2 = auth.uid() AND user_id_1 = posts.user_id)
          )
        )
      )
    )
  );

CREATE POLICY "Users can delete their own replies" ON post_replies
  FOR DELETE USING (user_id = auth.uid());

-- Add caption column to posts table
ALTER TABLE public.posts ADD COLUMN caption TEXT;

-- Enable realtime for post_replies
ALTER PUBLICATION supabase_realtime ADD TABLE public.post_replies;