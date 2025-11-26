-- Rename stories table to posts
ALTER TABLE stories RENAME TO posts;

-- Rename story_likes table to post_likes
ALTER TABLE story_likes RENAME TO post_likes;

-- Update post_likes column reference
ALTER TABLE post_likes RENAME COLUMN story_id TO post_id;

-- Update storage bucket
UPDATE storage.buckets SET name = 'posts', id = 'posts' WHERE id = 'stories';

-- Recreate RLS policies for posts table
DROP POLICY IF EXISTS "Users can delete their own stories" ON posts;
DROP POLICY IF EXISTS "Users can insert their own stories" ON posts;
DROP POLICY IF EXISTS "Users can view stories from friends" ON posts;

CREATE POLICY "Users can delete their own posts" ON posts
  FOR DELETE USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own posts" ON posts
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can view posts from friends" ON posts
  FOR SELECT USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM friendships
      WHERE (
        (user_id_1 = auth.uid() AND user_id_2 = posts.user_id) OR
        (user_id_2 = auth.uid() AND user_id_1 = posts.user_id)
      )
    )
  );

-- Recreate RLS policies for post_likes table
DROP POLICY IF EXISTS "Users can like stories from friends" ON post_likes;
DROP POLICY IF EXISTS "Users can unlike stories" ON post_likes;
DROP POLICY IF EXISTS "Users can view likes on stories they can see" ON post_likes;

CREATE POLICY "Users can like posts from friends" ON post_likes
  FOR INSERT WITH CHECK (
    user_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM posts
      WHERE posts.id = post_likes.post_id AND
      EXISTS (
        SELECT 1 FROM friendships
        WHERE (
          (user_id_1 = auth.uid() AND user_id_2 = posts.user_id) OR
          (user_id_2 = auth.uid() AND user_id_1 = posts.user_id)
        )
      )
    )
  );

CREATE POLICY "Users can unlike posts" ON post_likes
  FOR DELETE USING (user_id = auth.uid());

CREATE POLICY "Users can view likes on posts they can see" ON post_likes
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM posts
      WHERE posts.id = post_likes.post_id AND (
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

-- Update function name
DROP FUNCTION IF EXISTS delete_expired_stories();

CREATE OR REPLACE FUNCTION delete_expired_posts()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.posts WHERE expires_at < NOW();
END;
$$;