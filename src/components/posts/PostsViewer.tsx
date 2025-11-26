import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Heart, X, ChevronLeft, ChevronRight, Trash2, MessageCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";
import { PostReplies } from "./PostReplies";
import { LoadingSpinner } from "@/components/LoadingSpinner";

interface Post {
  id: string;
  user_id: string;
  image_url: string;
  filter: string | null;
  caption: string | null;
  created_at: string;
  expires_at: string;
  profile: {
    username: string;
  };
  likes: Array<{ user_id: string }>;
  replies: Array<{ id: string }>;
}

interface PostsViewerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialUserId: string | null;
  userId: string | undefined;
  friends: Array<{ id: string }>;
}

export const PostsViewer = ({
  open,
  onOpenChange,
  initialUserId,
  userId,
  friends,
}: PostsViewerProps) => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showReplies, setShowReplies] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (open && userId) {
      loadPosts();
      subscribeToPosts();
    }
  }, [open, userId, initialUserId]);

  const loadPosts = async () => {
    if (!userId) return;

    const friendIds = friends.map((f) => f.id);
    const allUserIds = [userId, ...friendIds];

    const { data } = await supabase
      .from("posts")
      .select(
        `
        *,
        profile:profiles!posts_user_id_fkey(username),
        likes:post_likes(user_id),
        replies:post_replies(id)
      `
      )
      .in("user_id", allUserIds)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });

    if (data) {
      setPosts(data as any);
      
      if (initialUserId) {
        const index = data.findIndex((p) => p.user_id === initialUserId);
        if (index !== -1) setCurrentIndex(index);
      }
    }
    setLoading(false);
  };

  const subscribeToPosts = () => {
    const postsChannel = supabase
      .channel("posts-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "posts" },
        () => loadPosts()
      )
      .subscribe();

    const likesChannel = supabase
      .channel("post-likes-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "post_likes" },
        () => loadPosts()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(postsChannel);
      supabase.removeChannel(likesChannel);
    };
  };

  const handleLike = async () => {
    if (!userId || !posts[currentIndex]) return;

    const post = posts[currentIndex];
    const hasLiked = post.likes.some((like) => like.user_id === userId);

    if (hasLiked) {
      await supabase
        .from("post_likes")
        .delete()
        .eq("post_id", post.id)
        .eq("user_id", userId);
    } else {
      await supabase.from("post_likes").insert({
        post_id: post.id,
        user_id: userId,
      });
    }

    loadPosts();
  };

  const handleDelete = async () => {
    if (!userId || !posts[currentIndex]) return;

    const post = posts[currentIndex];
    if (post.user_id !== userId) return;

    const { error } = await supabase.from("posts").delete().eq("id", post.id);

    if (!error) {
      toast({
        title: "Post deleted",
        description: "Your post has been removed.",
      });

      if (posts.length === 1) {
        onOpenChange(false);
      } else {
        loadPosts();
      }
    }
  };

  const goToPrevious = () => {
    setCurrentIndex((prev) => (prev === 0 ? posts.length - 1 : prev - 1));
  };

  const goToNext = () => {
    setCurrentIndex((prev) => (prev === posts.length - 1 ? 0 : prev + 1));
  };

  if (loading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg p-0">
          <div className="flex items-center justify-center h-[600px]">
            <LoadingSpinner size="lg" variant="spin" />
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (posts.length === 0) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg p-0">
          <div className="flex items-center justify-center h-[600px]">
            <p className="text-muted-foreground">No posts available</p>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  const currentPost = posts[currentIndex];
  const hasLiked = currentPost.likes.some((like) => like.user_id === userId);
  const isOwnPost = currentPost.user_id === userId;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-0 bg-background overflow-hidden">
        {/* Header */}
        <div className="absolute top-0 left-0 right-0 z-10 p-4 bg-gradient-to-b from-background/80 to-transparent">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Avatar className="w-10 h-10 border-2 border-primary">
                <AvatarFallback className="bg-gradient-primary text-primary-foreground font-semibold">
                  {currentPost.profile?.username?.charAt(0).toUpperCase() || "?"}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="font-semibold text-sm">
                  {currentPost.profile?.username || "Unknown"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(currentPost.created_at), {
                    addSuffix: true,
                  })}
                </p>
              </div>
            </div>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="hover:bg-background/50"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>

          {/* Progress bars */}
          <div className="flex gap-1 mt-3">
            {posts.map((_, index) => (
              <div
                key={index}
                className={`h-1 flex-1 rounded-full ${
                  index === currentIndex
                    ? "bg-primary"
                    : "bg-muted-foreground/30"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Post Image */}
        <div className="relative w-full h-[600px] bg-black flex items-center justify-center">
          <img
            src={currentPost.image_url}
            alt="Post"
            className="w-full h-full object-contain"
            style={{ filter: currentPost.filter || "" }}
          />

          {/* Navigation */}
          {posts.length > 1 && (
            <>
              <Button
                size="icon"
                variant="ghost"
                onClick={goToPrevious}
                className="absolute left-2 top-1/2 -translate-y-1/2 bg-background/50 hover:bg-background/70"
              >
                <ChevronLeft className="h-6 w-6" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={goToNext}
                className="absolute right-2 top-1/2 -translate-y-1/2 bg-background/50 hover:bg-background/70"
              >
                <ChevronRight className="h-6 w-6" />
              </Button>
            </>
          )}
        </div>

        {/* Caption */}
        {currentPost.caption && (
          <div className="absolute bottom-20 left-0 right-0 px-4">
            <p className="text-foreground text-sm bg-background/80 backdrop-blur-sm rounded-lg px-4 py-2">
              {currentPost.caption}
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-background/80 to-transparent">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                size="lg"
                variant="ghost"
                onClick={handleLike}
                className={`gap-2 ${
                  hasLiked ? "text-red-500" : "text-foreground"
                }`}
              >
                <Heart
                  className={`h-6 w-6 ${hasLiked ? "fill-current" : ""}`}
                />
                <span className="font-semibold">{currentPost.likes.length}</span>
              </Button>

              <Button
                size="lg"
                variant="ghost"
                onClick={() => setShowReplies(true)}
                className="gap-2"
              >
                <MessageCircle className="h-6 w-6" />
                <span className="font-semibold">{currentPost.replies.length}</span>
              </Button>
            </div>

            {isOwnPost && (
              <Button
                size="icon"
                variant="ghost"
                onClick={handleDelete}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-5 w-5" />
              </Button>
            )}
          </div>
        </div>

        {/* Replies Dialog */}
        <PostReplies
          open={showReplies}
          onOpenChange={setShowReplies}
          postId={currentPost.id}
          postOwnerId={currentPost.user_id}
          userId={userId || ""}
        />
      </DialogContent>
    </Dialog>
  );
};
